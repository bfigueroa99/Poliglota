import { describe, expect, it } from 'vitest';
import type { Pos, VimExercise } from '../core/types';
import { Vim, parseNormal } from './engine';
import { keyAllowed, vimGoalReached } from './goal';
import { formatKeys, keyCount, parseKeys, splitKeys } from './keys';
import { compilePattern } from './pattern';

function run(text: string, keys: string, cursor: Pos = [0, 0]): Vim {
  const v = new Vim(text, cursor);
  v.type(keys);
  return v;
}

describe('notación de teclas', () => {
  it('lee nombres entre ángulos y deja los "<" sueltos', () => {
    expect(parseKeys('ciwhola<Esc>')).toEqual(['c', 'i', 'w', 'h', 'o', 'l', 'a', 'Esc']);
    expect(parseKeys('<C-r>:s/a/b/<CR>')).toEqual(['C-r', ':', 's', '/', 'a', '/', 'b', '/', 'CR']);
    expect(parseKeys('a<b')).toEqual(['a', '<', 'b']);
    expect(parseKeys('<lt><Space>')).toEqual(['<', ' ']);
    expect(formatKeys(['c', 'w', 'Esc', '<'])).toBe('cw<Esc><lt>');
    // Un emoji es una tecla, como la que manda el teclado, no dos mitades (#207).
    expect(parseKeys('r😀x')).toEqual(['r', '😀', 'x']);
    expect(formatKeys(['f', '😀'])).toBe('f😀');
    expect(keyCount('dd<C-r>')).toBe(3);
  });

  it('el editor guarda las teclas tipeadas, también las de una macro solo una vez', () => {
    const v = run('a b c', 'qqxqu@q');
    expect(v.typed).toEqual(['q', 'q', 'x', 'q', 'u', '@', 'q']);
    expect(v.typed).toHaveLength(v.keyCount);
  });

  it('dos secuencias se separan donde terminan su principio y su final comunes', () => {
    // «lllldw» contra «wdw»: nada en común al principio, «dw» al final; en el medio, «llll» donde va «w».
    expect(splitKeys(parseKeys('lllldw'), parseKeys('wdw'))).toEqual({ prefix: 0, suffix: 2 });
    expect(splitKeys(parseKeys('wxxdw'), parseKeys('wdw'))).toEqual({ prefix: 1, suffix: 2 });
    // El final común no se come el principio: «aaa» contra «aa» comparte dos al principio y nada más.
    expect(splitKeys(parseKeys('aaa'), parseKeys('aa'))).toEqual({ prefix: 2, suffix: 0 });
    expect(splitKeys(parseKeys('xdw'), parseKeys('dw'))).toEqual({ prefix: 0, suffix: 2 });
    expect(splitKeys(parseKeys('ci"<Esc>'), parseKeys('ci"<Esc>'))).toEqual({ prefix: 4, suffix: 0 });
    expect(splitKeys([], parseKeys('dw'))).toEqual({ prefix: 0, suffix: 0 });
  });
});

describe('parser del modo normal', () => {
  it('distingue comandos completos, a medias e inválidos', () => {
    expect(parseNormal(['d'])).toBe('incomplete');
    expect(parseNormal(['d', 'i'])).toBe('incomplete');
    expect(parseNormal(['2', 'd', '3'])).toBe('incomplete');
    expect(parseNormal(['d', 'Esc'])).toBe('invalid');
    const p = parseNormal(['2', 'd', '3', 'w']);
    expect(p).toMatchObject({ count: 2, op: 'd', opCount: 3, motion: 'w' });
    expect(parseNormal(['"', 'a', 'y', 'y'])).toMatchObject({ reg: 'a', op: 'y', double: true });
    expect(parseNormal(['g', 'U', 'i', 'w'])).toMatchObject({ op: 'gU', textObj: { around: false, ch: 'w' } });
  });
});

describe('movimientos', () => {
  it('hjkl y el límite de la línea', () => {
    const v = run('hola\nmundo', 'lllll');
    expect(v.cursor).toEqual([0, 3]);
    v.type('j');
    expect(v.cursor).toEqual([1, 3]);
    v.type('$k');
    expect(v.cursor).toEqual([0, 3]);
  });

  it('j y k recuerdan la columna deseada', () => {
    const v = run('una línea larga\nx\notra línea larga', '$jj');
    expect(v.cursor).toEqual([2, 15]);
    const w = run('abcdef\nab\nabcdef', '4ljj');
    expect(w.cursor).toEqual([2, 4]);
  });

  it('w, b y e con palabras y puntuación', () => {
    const v = run('foo.bar baz', 'w');
    expect(v.cursor).toEqual([0, 3]);
    v.type('w');
    expect(v.cursor).toEqual([0, 4]);
    v.type('w');
    expect(v.cursor).toEqual([0, 8]);
    v.type('b');
    expect(v.cursor).toEqual([0, 4]);
    v.type('e');
    expect(v.cursor).toEqual([0, 6]);
    expect(run('foo.bar baz', 'W').cursor).toEqual([0, 8]);
    expect(run('foo.bar baz', 'E').cursor).toEqual([0, 6]);
  });

  it('w cruza líneas y se detiene en las vacías', () => {
    const v = run('uno\n\n  dos', 'w');
    expect(v.cursor).toEqual([1, 0]);
    v.type('w');
    expect(v.cursor).toEqual([2, 2]);
    v.type('b');
    expect(v.cursor).toEqual([1, 0]);
  });

  it('ge vuelve al final de la palabra anterior', () => {
    expect(run('foo bar', 'ge', [0, 5]).cursor).toEqual([0, 2]);
  });

  it('e sin más palabras va al último carácter del buffer, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    const cases: [string, string, Pos, string, Pos, string][] = [
      // Solo: va al último carácter, también desde los blancos del final y con una cuenta que no alcanza.
      ['ab    ', 'e', [0, 4], 'ab    ', [0, 5], 'normal'],
      ['ab    ', 'e', [0, 1], 'ab    ', [0, 5], 'normal'],
      ['ab    ', 'E', [0, 2], 'ab    ', [0, 5], 'normal'],
      [' x\n .. \n ', 'eee', [0, 1], ' x\n .. \n ', [2, 0], 'normal'],
      ['  x .. ab \n  ab\t', '2e', [1, 0], '  x .. ab \n  ab\t', [1, 4], 'normal'],
      // Con un operador, llega hasta ahí; desde el último carácter, toma ese.
      ['xy ab', 'de', [0, 4], 'xy a', [0, 3], 'normal'],
      ['xy ab', 'ceX<Esc>', [0, 4], 'xy aX', [0, 4], 'normal'],
      ['ab    ', 'de', [0, 2], 'ab', [0, 1], 'normal'],
      ['ab\n   ', 'de', [0, 1], 'a', [0, 0], 'normal'],
      ['\n', 'de', [0, 0], '', [0, 0], 'normal'],
      ['  \n ', 'ceX<Esc>', [1, 0], '  \nX', [1, 0], 'normal'],
      ['xy ab  ', '2cwX<Esc>', [0, 3], 'xy X', [0, 3], 'normal'],
      // En visual, el cursor queda sobre el salto de línea final.
      ['ab    ', 've', [0, 2], 'ab    ', [0, 6], 'visual'],
      ['xy ab', 'v3e', [0, 0], 'xy ab', [0, 5], 'visual'],
      ['xy ab', 'wve', [0, 0], 'xy ab', [0, 4], 'visual'],
      // Sin más palabras falla y corta la macro, aunque se haya movido; si llegó al final de una palabra, sigue.
      ['xy ab', 'qqe~q$@q', [0, 0], 'xY ab', [0, 4], 'normal'],
      ['xy ab', 'qqe~q0w@q', [0, 0], 'xY aB', [0, 4], 'normal'],
      ['ab cd ef\nab   ', 'qqexqj0l@q', [0, 0], 'a cd ef\nab   ', [1, 4], 'normal'],
      ['ab cd  ', 'qqexq@q@q', [0, 0], 'a c  ', [0, 4], 'normal'],
      ['ab\n  ', 'qqexq@q', [0, 0], 'a\n  ', [1, 1], 'normal'],
      ['ab cd ef\nab cd', 'qq3exqj0@q', [0, 0], 'ab cd e\nab cd', [1, 4], 'normal'],
      // Con un operador no falla: la macro sigue.
      ['ab cd ef\nab   ', 'qqdexqj0l@q', [0, 0], 'cd ef\n', [1, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('c, d e y con h, l o w que no pueden moverse operan sobre nada, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    // Con un operador, Vim no cancela `h` en la columna 0 (`nv_left` solo pita), `l` en una línea vacía (`nv_right`)
    // ni `w` al final del buffer (`nv_wordcmd` solo falla sin operador): el operador corre sobre un rango vacío.
    const cases: [string, string, Pos, string, Pos, string][] = [
      // `cw` en la última línea vacía, o en un buffer vacío, entra a insertar.
      ['ab\n', 'GcwX<Esc>', [0, 0], 'ab\nX', [1, 0], 'normal'],
      ['ab\n', 'GcWX<Esc>', [0, 0], 'ab\nX', [1, 0], 'normal'],
      ['ab\n', 'G2cwX<Esc>', [0, 0], 'ab\nX', [1, 0], 'normal'],
      ['', 'cwX<Esc>', [0, 0], 'X', [0, 0], 'normal'],
      // `cl` en una línea vacía y `ch` en la columna 0, también.
      ['ab\n\ncd', 'clX<Esc>', [1, 0], 'ab\nX\ncd', [1, 0], 'normal'],
      ['ab\n', 'G2clX<Esc>', [0, 0], 'ab\nX', [1, 0], 'normal'],
      ['ab\n', 'Gc<Space>X<Esc>', [0, 0], 'ab\nX', [1, 0], 'normal'],
      ['ab\n', 'Gc<Right>X<Esc>', [0, 0], 'ab\nX', [1, 0], 'normal'],
      ['ab', 'chX<Esc>', [0, 0], 'Xab', [0, 0], 'normal'],
      ['ab\ncd', 'c<Left>X<Esc>', [0, 0], 'Xab\ncd', [0, 0], 'normal'],
      // No corta la macro, y `.` repite el cambio.
      ['ab\ncd', 'qqchX<Esc>jq@q', [0, 0], 'Xab\nXcd', [1, 0], 'normal'],
      ['ab\ncd', 'qqdhxjq@q', [0, 0], 'b\nd', [1, 0], 'normal'],
      ['ab\n\n', 'qqdwiX<Esc>qu@q', [2, 0], 'ab\n\nX', [2, 0], 'normal'],
      ['ab\n', 'GcwX<Esc>k$.', [0, 0], 'aX\nX', [0, 1], 'normal'],
      // `yw` en la última línea vacía copia nada: `P` ya no pega la línea de antes.
      ['ab\n', 'yyGywP', [0, 0], 'ab\n', [1, 0], 'normal'],
      // `d` y `c` sobre nada no tocan los registros: `P` pega lo que había (también `x` en una línea vacía).
      ['ab\n', 'yyGdwP', [0, 0], 'ab\nab\n', [1, 0], 'normal'],
      ['ab', 'yydhP', [0, 0], 'ab\nab', [0, 0], 'normal'],
      ['ab\n', 'yyjxP', [0, 0], 'ab\nab\n', [1, 0], 'normal'],
      ['ab', '"ayy"adh"ap', [0, 0], 'ab\nab', [1, 0], 'normal'],
      ['ab\n', 'yyGcwX<Esc>P', [0, 0], 'ab\nab\nX', [1, 0], 'normal'],
      ['ab', 'yychX<Esc>p', [0, 0], 'Xab\nab', [1, 0], 'normal'],
      // Sin operador siguen fallando y cortan la macro; `b` y `j` fallan también con uno.
      ['ab\ncd', 'qqhxjq@q', [0, 0], 'b\ncd', [1, 0], 'normal'],
      ['ab\n', 'qqGwxq@q', [0, 0], 'ab\n', [1, 0], 'normal'],
      ['ab', 'cbX<Esc>', [0, 0], 'ab', [0, 0], 'normal'],
      ['ab\n', 'GcjX<Esc>', [0, 0], 'ab\n', [1, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('un d sobre nada cuenta como cambio: . lo repite y u lo deshace primero, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    const cases: [string, string, Pos, string, Pos, string][] = [
      // `.` repite el `d` vacío, no el cambio de antes.
      ['abc\nabc', 'x0dhj.', [0, 1], 'ac\nabc', [1, 0], 'normal'],
      ['abc\n', 'lxGdwgg.', [0, 0], '\n', [0, 0], 'normal'],
      ['ab\n\ncd', 'jxk.', [0, 0], 'b\n\ncd', [0, 0], 'normal'],
      ['ab\n', 'Gdwk.', [0, 0], '\n', [0, 0], 'normal'],
      ['ab cd', '0Xw.', [0, 0], 'abcd', [0, 2], 'normal'],
      ['abc\ndef', '0dhj$.', [0, 0], 'abc\ndf', [1, 1], 'normal'],
      // `u` deshace primero el paso vacío, con el cursor donde se hizo.
      ['ab', 'xdhu', [0, 1], 'a', [0, 0], 'normal'],
      ['ab', 'xXu', [0, 1], 'a', [0, 0], 'normal'],
      ['abc', '$x0dhu', [0, 0], 'ab', [0, 0], 'normal'],
      ['ab\n', 'GdwkA!<Esc>Gdwu', [0, 0], 'ab!\n', [1, 0], 'normal'],
      // Uno inclusivo sobre una línea vacía (`D`, `d$`, `de`, `diW`) cuenta para `.`, pero no deja paso de deshacer.
      ['ab\n\ncd', 'xjDu', [0, 0], 'ab\n\ncd', [0, 0], 'normal'],
      ['ab\n\ncd', 'xjdiWu', [0, 0], 'ab\n\ncd', [0, 0], 'normal'],
      ['ab\n', 'xGdeu', [0, 0], 'ab\n', [0, 0], 'normal'],
      ['ab\n\ncd', 'jDk.', [0, 0], '\n\ncd', [0, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('un <, >, gu, gU, g~ o 3J que no cambia nada deja igual su paso de deshacer, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    // `op_shift`, `op_tilde` y `do_join` guardan el deshacer antes de mirar si algo cambia: el `u` siguiente deshace
    // ese paso vacío, no lo de antes (issue #196).
    const cases: [string, string, Pos, string, Pos, string][] = [
      ['foo bar', 'Acd<Esc><<u', [0, 0], 'foo barcd', [0, 0], 'normal'],
      ['foo bar', 'Acd<Esc>0<<u', [0, 0], 'foo barcd', [0, 0], 'normal'],
      ['uno\ndos', 'jAx<Esc>k<ju', [0, 0], 'uno\ndosx', [0, 2], 'normal'],
      ['\nfoo', 'jAx<Esc>k>>u', [0, 0], '\nfoox', [0, 0], 'normal'],
      ['uno dos', 'Ax<Esc>guiwu', [0, 0], 'uno dosx', [0, 4], 'normal'],
      ['UNO DOS', 'AX<Esc>gUiwu', [0, 0], 'UNO DOSX', [0, 4], 'normal'],
      ['uno 123', 'A4<Esc>g~iwu', [0, 0], 'uno 1234', [0, 4], 'normal'],
      ['uno dos', 'Ax<Esc>gu$u', [0, 0], 'uno dosx', [0, 7], 'normal'],
      ['uno dos', 'Ax<Esc>vuu', [0, 0], 'uno dosx', [0, 7], 'normal'],
      ['UNO DOS', 'AX<Esc>vUu', [0, 0], 'UNO DOSX', [0, 7], 'normal'],
      ['123', 'A4<Esc>v~u', [0, 0], '1234', [0, 3], 'normal'],
      // `3J` en la última línea se recorta a una sola y no falla; `J` y `2J` sí fallan, sin paso.
      ['uno\ndos', 'jAx<Esc>3Ju', [0, 0], 'uno\ndosx', [1, 3], 'normal'],
      ['uno\ndos', 'jAx<Esc>Ju', [0, 0], 'uno\ndos', [1, 2], 'normal'],
      ['uno\ndos', 'jAx<Esc>2Ju', [0, 0], 'uno\ndos', [1, 2], 'normal'],
      ['uno\ndos', 'jAx<Esc>3Juu', [0, 0], 'uno\ndos', [1, 2], 'normal'],
      // Sin fallar: lleva el cursor a la columna 0 (no al primer no blanco) y la macro sigue (#199, punto 2).
      ['uno\n  dos', 'j$3J', [0, 0], 'uno\n  dos', [1, 0], 'normal'],
      ['uno\n  dos', 'j$qq3Jxq', [0, 0], 'uno\n dos', [1, 0], 'normal'],
      // `3<<` con menos líneas que la cuenta falla, sin paso.
      ['uno dos', 'Ax<Esc>3<<u', [0, 0], 'uno dos', [0, 6], 'normal'],
      // El segundo `u` deshace lo de antes, `<C-r>` rehace el paso vacío y `.` repite el comando, no la inserción. El
      // `.` de un `3J` recortado repite la cuenta recortada: en la última línea es un `J` que falla, sin paso.
      ['foo bar', 'Acd<Esc><<uu', [0, 0], 'foo bar', [0, 6], 'normal'],
      ['foo bar', 'Acd<Esc><<u<C-r>u', [0, 0], 'foo barcd', [0, 0], 'normal'],
      ['foo bar', 'Ax<Esc><<.u', [0, 0], 'foo barx', [0, 0], 'normal'],
      ['uno\ndos', 'jAx<Esc>3J.uu', [0, 0], 'uno\ndos', [1, 2], 'normal'],
      ['a\nb\nc\nd', 'G3Jgg.', [0, 0], 'a b\nc\nd', [0, 1], 'normal'],
      ['a\nb\nc\nd', 'jj3Jgg.', [0, 0], 'a b\nc d', [0, 1], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('un ~, un r, un :< o un operador sobre nada que no cambia nada deja igual su paso de deshacer, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    // `n_swapchar`, `nv_replace` y `ex_operators` guardan el deshacer antes de mirar si algo cambia (issue #201).
    const cases: [string, string, Pos, string, Pos, string][] = [
      // `~` sin operador: el `u` deshace el paso vacío; el segundo, lo de antes. `.` también deja el suyo.
      ['123', 'A4<Esc>~u', [0, 0], '1234', [0, 3], 'normal'],
      ['123', 'A4<Esc>~uu', [0, 0], '123', [0, 2], 'normal'],
      ['123', 'A4<Esc>03~u', [0, 0], '1234', [0, 0], 'normal'],
      ['123', 'A4<Esc>0~.u', [0, 0], '1234', [0, 1], 'normal'],
      // En una línea vacía `~` falla: no deja paso y corta el resto del `:normal`.
      ['ab\n\ncd', 'xj~u', [0, 0], 'ab\n\ncd', [0, 0], 'normal'],
      ['ab\n\ncd', 'j:normal ~ix<CR>', [0, 0], 'ab\n\ncd', [1, 0], 'normal'],
      // `h` en la columna 0 y `l` en una línea vacía no cancelan ningún operador: corre sobre nada, sin fallar.
      ['abc', 'Ax<Esc>0guhu', [0, 0], 'abcx', [0, 0], 'normal'],
      ['abc', 'Ax<Esc>0gUhu', [0, 0], 'abcx', [0, 0], 'normal'],
      ['abc', 'Ax<Esc>0g~hu', [0, 0], 'abcx', [0, 0], 'normal'],
      ['abc', 'Ax<Esc>0<hu', [0, 0], 'abcx', [0, 0], 'normal'],
      ['abc', 'Ax<Esc>0>hu', [0, 0], 'abcx', [0, 0], 'normal'],
      ['abc', ':normal 0guhx<CR>', [0, 0], 'bc', [0, 0], 'normal'],
      ['abc', ':normal 0<hx<CR>', [0, 0], 'bc', [0, 0], 'normal'],
      ['abc', '0guhix<Esc>', [0, 0], 'xabc', [0, 0], 'normal'],
      ['ab\n', 'xGgulu', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGgUlu', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGg~lu', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xG<lu', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xG>lu', [0, 0], 'b\n', [1, 0], 'normal'],
      // `<h` corre la línea entera aunque el rango esté vacío.
      ['    abc', '<h', [0, 0], 'abc', [0, 0], 'normal'],
      // `gu`, `gU` y `g~` con `h` en la columna 0 cambian el carácter del cursor en la primera línea y la línea entera en
      // las demás (`op_tilde` retrocede el final con `dec`); `.` repite el `h`.
      ['ABC', '0guh', [0, 0], 'aBC', [0, 0], 'normal'],
      ['ABC', '02gu<Left>', [0, 0], 'aBC', [0, 0], 'normal'],
      ['ABC', '0guh$.', [0, 0], 'abC', [0, 1], 'normal'],
      ['AB\nCD', 'j0guh', [0, 0], 'AB\ncd', [1, 0], 'normal'],
      ['AB\nCD', 'j0g~h', [0, 0], 'AB\ncd', [1, 0], 'normal'],
      ['abcd\nEFGHIJ', 'j0guh', [0, 0], 'abcd\nefghij', [1, 0], 'normal'],
      // No depende del movimiento: cualquier rango exclusivo vacío en la columna 0 (`0`, `^`, una marca, `<BS>`).
      ['ABC', '0gu0', [0, 0], 'aBC', [0, 0], 'normal'],
      ['ABC', 'gu^', [0, 0], 'aBC', [0, 0], 'normal'],
      ['ABC', '0ma0gu`a', [0, 0], 'aBC', [0, 0], 'normal'],
      ['ABC', 'gu<BS>', [0, 0], 'aBC', [0, 0], 'normal'],
      ['ABC', '0g~0', [0, 0], 'aBC', [0, 0], 'normal'],
      ['ABC\nDEF', 'j0gu0', [0, 0], 'ABC\ndef', [1, 0], 'normal'],
      ['ABC\nDEF', 'j0g~0', [0, 0], 'ABC\ndef', [1, 0], 'normal'],
      ['ABC\nDEF', 'jgu^', [0, 0], 'ABC\ndef', [1, 0], 'normal'],
      ['ABC', '0gUl', [0, 0], 'ABC', [0, 0], 'normal'],
      // `<BS>` en [0, 0] tampoco cancela el operador.
      ['abc', ':normal 0d<BS>x<CR>', [0, 0], 'bc', [0, 0], 'normal'],
      ['abc', ':normal 0y<BS>x<CR>', [0, 0], 'bc', [0, 0], 'normal'],
      ['abc', 'Ax<Esc>0<<BS>u', [0, 0], 'abcx', [0, 0], 'normal'],
      ['ab\n\ncd', 'j:normal gUlix<CR>', [0, 0], 'ab\nx\ncd', [1, 0], 'normal'],
      ['    a\n    b', '0<hj.', [0, 0], 'a\nb', [1, 0], 'normal'],
      // `r` con el mismo carácter.
      ['123', 'A4<Esc>0r1u', [0, 0], '1234', [0, 0], 'normal'],
      ['123', 'A4<Esc>0r1uu', [0, 0], '123', [0, 2], 'normal'],
      ['123', 'A4<Esc>0r1u<C-r>u', [0, 0], '1234', [0, 0], 'normal'],
      ['123', 'A4<Esc>0r1l.u', [0, 0], '1234', [0, 1], 'normal'],
      ['113', 'A4<Esc>02r1u', [0, 0], '1134', [0, 0], 'normal'],
      // `:<` y `:>` sin efecto: el paso guarda el cursor en el primer no blanco de la primera línea del rango.
      ['uno dos', 'Ax<Esc>:<<CR>u', [0, 0], 'uno dosx', [0, 0], 'normal'],
      ['uno dos', 'Ax<Esc>:<<CR>uu', [0, 0], 'uno dos', [0, 6], 'normal'],
      ['uno dos', 'Ax<Esc>:<<CR>u<C-r>u', [0, 0], 'uno dosx', [0, 0], 'normal'],
      ['  uno dos', 'Ax<Esc>:<<CR>u', [0, 0], '  uno dosx', [0, 2], 'normal'],
      ['\nfoo', 'jAx<Esc>k:><CR>u', [0, 0], '\nfoox', [0, 0], 'normal'],
      ['uno\ndos', 'jAx<Esc>:1<<CR>u', [0, 0], 'uno\ndosx', [0, 0], 'normal'],
      ['uno\ndos', 'jAx<Esc>:%<<CR>u', [0, 0], 'uno\ndosx', [0, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it(':< y :> corren las líneas del rango, con cuenta y repetidos, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`), con la sangría del motor: cuatro espacios donde Vim, con
    // `shiftwidth=8`, pone un tab. El cursor queda en el primer no blanco de la última línea; `u`, en el de la primera.
    const cases: [string, string, string, Pos][] = [
      ['a\nb\nc\nd', ':1,2><CR>', '    a\n    b\nc\nd', [1, 4]],
      ['a\nb\nc\nd', ':1,2>><CR>', '        a\n        b\nc\nd', [1, 8]],
      ['a\nb\nc\nd', ':> 2<CR>', '    a\n    b\nc\nd', [1, 4]],
      // Con cuenta, empieza en la última línea del rango, y la cuenta que se pasa del final llega hasta el final.
      ['a\nb\nc\nd', ':1,2> 2<CR>', 'a\n    b\n    c\nd', [2, 4]],
      ['a\nb\nc\nd', ':> 9<CR>', '    a\n    b\n    c\n    d', [3, 4]],
      ['a\nb\nc\nd', ':%><CR>u', 'a\nb\nc\nd', [0, 0]],
      ['a\nb\nc\nd', 'G:1,2><CR>u', 'a\nb\nc\nd', [0, 0]],
      ['a\n\nb', ':%><CR>', '    a\n\n    b', [2, 4]],
      ['    a\n  b', ':%<<CR>', 'a\nb', [1, 0]],
      ['    a\n  b', ':%<<CR>u', '    a\n  b', [0, 4]],
      ['\ta\n b', ':%<<CR>', 'a\nb', [1, 0]],
      ['a\nb\nc', ':2<<CR>', 'a\nb\nc', [1, 0]],
      ['a\nb\nc', 'Vj:><CR>', '    a\n    b\nc', [1, 4]],
      ['a\nb\nc', 'jVj:><CR>u', 'a\nb\nc', [1, 0]],
      ['a\nb', ':g/./><CR>', '    a\n    b', [1, 4]],
      ['a\nb', ':g/./><CR>u', 'a\nb', [0, 0]],
      // Una cuenta de 0 o algo detrás que no es una cuenta es un error: no cambia nada.
      ['a\nb', ':>0<CR>', 'a\nb', [0, 0]],
      ['a\nb', ':%>x<CR>', 'a\nb', [0, 0]],
      // Los `>` repetidos van juntos: `:> > 2` son dos con cuenta, `:>> >` es un error.
      ['a\nb', ':>>><CR>', '            a\nb', [0, 12]],
      ['a\nb', ':> > 2<CR>', '        a\n        b', [1, 8]],
      ['a\nb', ':>> ><CR>', 'a\nb', [0, 0]],
      // Un comando que falla (una cuenta de 0, uno que el editor no tiene) corta la macro.
      ['a\nb\nc', 'qq:>0<CR>jq@q', 'a\nb\nc', [1, 0]],
      ['a\nb\nc', 'qq:foo<CR>jq@q', 'a\nb\nc', [1, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, 'normal']);
    }
  });

  it('un c que no cambia nada deja igual su paso de deshacer, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    const cases: [string, string, Pos, string, Pos, string][] = [
      // Sobre una línea vacía, todo `c` (exclusivo, inclusivo, por líneas o en visual) deja un paso: `u` lo deshace a él.
      ['ab\n', 'xGcl<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGs<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGC<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGc$<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGcw<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGch<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xG2cl<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGcc<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGS<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGvc<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGVc<Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n\ncd', 'xjC<Esc>u', [0, 0], 'b\n\ncd', [1, 0], 'normal'],
      // El segundo `u` deshace lo de antes, y `<C-r>` rehace el paso vacío.
      ['ab\n', 'xGcl<Esc>uu', [0, 0], 'ab\n', [0, 0], 'normal'],
      ['ab\n', 'xGcl<Esc>u<C-r>u', [0, 0], 'b\n', [1, 0], 'normal'],
      // `.` lo repite, y también deja su paso.
      ['ab\n', 'xGcl<Esc>k.u', [0, 0], 'b\n', [0, 0], 'normal'],
      // Por `:normal` (también con un rango o desde `:g`) es igual.
      ['ab\n', 'x:norm Gcl<CR>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'x:2norm cl<CR>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'x:norm Gs<CR>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'x:g/^$/norm cl<CR>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'x:norm Gi<CR>u', [0, 0], 'ab\n', [0, 0], 'normal'],
      // Entrar a insertar sin `c` y salir sin escribir no deja paso.
      ['ab\n', 'xGi<Esc>u', [0, 0], 'ab\n', [0, 0], 'normal'],
      ['ab\n', 'xGa<Esc>u', [0, 0], 'ab\n', [0, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('ge sin palabra anterior va al principio del buffer, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    const cases: [string, string, Pos, string, Pos, string][] = [
      // Desde la primera palabra, o después de llegar al final de otra, va a [0, 0].
      ['ab  ', 'ege', [0, 0], 'ab  ', [0, 0], 'normal'],
      ['ab cd', 'ge', [0, 1], 'ab cd', [0, 0], 'normal'],
      ['ab cd', 'gE', [0, 1], 'ab cd', [0, 0], 'normal'],
      ['ab\ncd', 'gege', [1, 1], 'ab\ncd', [0, 0], 'normal'],
      // Una cuenta que no alcanza llega a [0, 0] sin fallar.
      ['ab cd', '3ge', [0, 4], 'ab cd', [0, 0], 'normal'],
      ['ab cd', '2gex', [0, 4], 'b cd', [0, 0], 'normal'],
      // Con un operador, el rango llega hasta el primer carácter, incluido.
      ['ab cd', 'dge', [0, 1], ' cd', [0, 0], 'normal'],
      ['ab cd', 'd3ge', [0, 4], '', [0, 0], 'normal'],
      // Con blancos al principio del buffer, la búsqueda que los cruza también termina en [0, 0].
      [' ab', 'd2ge', [0, 2], '', [0, 0], 'normal'],
      ['ab cd', 'c3geZ<Esc>', [0, 4], 'Z', [0, 0], 'normal'],
      ['ab cd', 'yge$p', [0, 1], 'ab cdab', [0, 6], 'normal'],
      ['ab cd', 'vged', [0, 1], ' cd', [0, 0], 'normal'],
      // Ya en [0, 0] falla: no borra nada y corta la macro.
      ['ab', 'dge', [0, 0], 'ab', [0, 0], 'normal'],
      ['ab cd', 'qqgexq$@q', [0, 1], ' cd', [0, 0], 'normal'],
      ['ab cd', 'qq0gexq$@q', [0, 1], 'b cd', [0, 0], 'normal'],
      // Una vuelta de la cuenta que empieza en [0, 0], porque ahí terminaba una palabra, falla: el cursor queda ahí, el
      // operador se cancela y la macro se corta. Llegar a [0, 0] a mitad de una vuelta, en cambio, termina bien.
      ['a _ \n b', 'd3ge', [1, 1], 'a _ \n b', [0, 0], 'normal'],
      ['a _ b', 'qq3ge~q$@q', [0, 2], 'A _ b', [0, 0], 'normal'],
      ['a _ b', '3gex', [0, 4], ' _ b', [0, 0], 'normal'],
      ['a _ b', 'v3ged', [0, 4], '', [0, 0], 'normal'],
      ['.a.a_.b', 'd2gE', [0, 2], 'a_.b', [0, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('0, ^, $, gg y G', () => {
    const v = run('  hola\nchao\n  fin', '$');
    expect(v.cursor).toEqual([0, 5]);
    v.type('0');
    expect(v.cursor).toEqual([0, 0]);
    v.type('^');
    expect(v.cursor).toEqual([0, 2]);
    v.type('G');
    expect(v.cursor).toEqual([2, 2]);
    v.type('gg');
    expect(v.cursor).toEqual([0, 2]);
    v.type('2G');
    expect(v.cursor).toEqual([1, 0]);
  });

  it('f, t, F, T y su repetición con ; y ,', () => {
    const v = run('a,b,c,d', 'f,');
    expect(v.cursor).toEqual([0, 1]);
    v.type(';');
    expect(v.cursor).toEqual([0, 3]);
    v.type(',');
    expect(v.cursor).toEqual([0, 1]);
    expect(run('a,b,c,d', 't,;').cursor).toEqual([0, 2]);
    expect(run('a,b,c,d', '2f,').cursor).toEqual([0, 3]);
    expect(run('a,b,c,d', 'F,', [0, 6]).cursor).toEqual([0, 5]);
    expect(run('a,b,c,d', 'T,', [0, 6]).cursor).toEqual([0, 6]);
    expect(run('abc', 'fz').cursor).toEqual([0, 0]);
  });

  it('% salta al paréntesis que corresponde, también entre líneas', () => {
    expect(run('if (a(b)) {', '%').cursor).toEqual([0, 8]);
    expect(run('fn main() {\n    x\n}', '$%').cursor).toEqual([2, 0]);
  });

  // Lo esperado sale de `vim -Nu NONE -i NONE -Es` (9.1): sin `%` en 'cpoptions', `%` salta lo que está entre comillas
  // dobles (si la línea tiene un número par) y los caracteres entre comillas simples, como `'('`.
  it('% no cuenta los paréntesis entre comillas', () => {
    expect(run('f(")") y', '%', [0, 1]).cursor).toEqual([0, 5]);
    expect(run('f(")") y', '%', [0, 5]).cursor).toEqual([0, 1]);
    expect(run('f(")",\n")") y', '%', [0, 1]).cursor).toEqual([1, 3]);
    // Con un número impar de comillas en la línea, no se sabe qué está adentro: cuentan todos.
    expect(run('(")', '%').cursor).toEqual([0, 2]);
    // Desde adentro de unas comillas, lo que queda afuera no cuenta: `%` falla y el cursor no se mueve.
    expect(run('say "a(b" (c)', '%', [0, 5]).cursor).toEqual([0, 5]);
    expect(run('say "a(b)" (c)', '%', [0, 6]).cursor).toEqual([0, 8]);
    expect(run("f('(') x", '%', [0, 1]).cursor).toEqual([0, 5]);
    expect(run("f(')') x", '%', [0, 1]).cursor).toEqual([0, 5]);
    expect(run("f('\\)') x", '%', [0, 1]).cursor).toEqual([0, 6]);
  });

  it('% sigue las comillas de una línea que termina en \\ (o detrás de una que termina así)', () => {
    expect(run('"(a\\)\n")\\', '%%', [1, 0]).cursor).toEqual([0, 1]);
    expect(run(')(" ) \\\n a)', '%', [1, 1]).cursor).toEqual([0, 1]);
    expect(run('"(\\\n\\()"(', '%', [1, 2]).cursor).toEqual([0, 1]);
    expect(run('f("\\)",\n)x', '%', [0, 1]).cursor).toEqual([1, 0]);
  });

  it('% empareja un paréntesis escapado solo con otro escapado', () => {
    expect(run('f(\\)) x', '%', [0, 1]).cursor).toEqual([0, 4]);
    expect(run('\\(a(b)\\) x', '%', [0, 1]).cursor).toEqual([0, 7]);
  });

  it('{ y } saltan entre párrafos', () => {
    const v = run('a\nb\n\nc\nd\n\ne', '}');
    expect(v.cursor).toEqual([2, 0]);
    v.type('}');
    expect(v.cursor).toEqual([5, 0]);
    v.type('{');
    expect(v.cursor).toEqual([2, 0]);
  });

  it('{ y } con una cuenta mayor que los párrafos que quedan fallan, como en Vim', () => {
    // Lo esperado sale de `vim -Nu NONE -Es` (9.1) con el mismo texto: `findpar` falla si llega al borde del
    // archivo con cuenta por gastar. Con la cuenta justa, el último paso sí llega al borde.
    const text = 'a\nb\n\nc\nd\n\ne';
    expect(run(text, '3}').cursor).toEqual([6, 0]);
    expect(run(text, '4}').cursor).toEqual([0, 0]);
    expect(run(text, 'd3}').text).toBe('');
    expect(run(text, 'd4}').text).toBe(text);
    expect(run(text, 'G3{').cursor).toEqual([0, 0]);
    expect(run(text, 'G4{').cursor).toEqual([6, 0]);
    expect(run(text, 'Gd4{').text).toBe(text);
    expect(run(text, 'Gd3{').text).toBe('e');
    const y = run(text, 'y4}P');
    expect(y.text).toBe(text);
    expect(y.cursor).toEqual([0, 0]);
  });

  it('búsqueda con / ? n N y *', () => {
    const v = run('uno dos\ntres dos\ncuatro', '/dos<CR>');
    expect(v.cursor).toEqual([0, 4]);
    v.type('n');
    expect(v.cursor).toEqual([1, 5]);
    v.type('n');
    expect(v.cursor).toEqual([0, 4]);
    v.type('N');
    expect(v.cursor).toEqual([1, 5]);
    expect(run('uno dos\ntres dos', '?uno<CR>', [1, 0]).cursor).toEqual([0, 0]);
    expect(run('foo bar foo', '*').cursor).toEqual([0, 8]);
    expect(run('foo foobar foo', '*').cursor).toEqual([0, 11]);
  });

  // Lo que esperan salió de Vim 9.1. Las columnas del motor son de JavaScript (UTF-16): un emoji ocupa dos.
  it('\\< \\>, * y # cuentan como letras las que tienen tilde, la ñ y la ü', () => {
    const cases: [string, string, Pos][] = [
      ['está bien y está mal', '*', [0, 12]],
      ['está bien y está mal', '3w#', [0, 0]],
      ['está bien y está mal', '3w*', [0, 0]],
      ['él dijo: él viene', '*', [0, 9]],
      ['año años año', '*', [0, 9]],
      ['año años año', '**', [0, 0]],
      ['acción reacción acción', '*', [0, 16]],
      ['über uber über', '*', [0, 10]],
      ['niño niños niño', 'w*', [0, 5]],
      ['café\ncafé con leche', '*', [1, 0]],
      ['aúnico único', '/\\<único<CR>', [0, 7]],
      ['está estábamos está', '/está\\><CR>', [0, 15]],
      ['𠀀a 𠀀a', '/\\<𠀀a<CR>', [0, 4]],
      // El . toma un emoji entero, y una coincidencia vacía junto a uno no deja la búsqueda dando vueltas.
      ['x😀y x😀y', '/x.y<CR>', [0, 5]],
      ['😀😀', '/x*<CR>', [0, 2]],
      ['a😀b', '/x*<CR>', [0, 1]],
      // Un ] suelto es literal, también junto a \\<.
      ['a]b a]b', '/a]b<CR>', [0, 4]],
      ['aúnico] único]', '/\\<único]<CR>', [0, 8]],
    ];
    for (const [text, keys, cursor] of cases) expect([keys, run(text, keys).cursor]).toEqual([keys, cursor]);
    expect(run('está estás está', ':s/\\<está\\>/es/g<CR>').text).toBe('es estás es');
    expect(run('über Über', ':s/\\<über\\>/x/gi<CR>').text).toBe('x x');
    expect(run('𠀀 𠀀', ':s/\\</[/g<CR>').text).toBe('[𠀀 [𠀀');
    // Lo que la bandera `u` no acepta sigue compilando como antes (pattern.ts).
    expect(compilePattern('a\\{2}')).not.toBeNull();
  });

  it('avisa cuando no encuentra el patrón', () => {
    const v = run('hola', '/xyz<CR>');
    expect(v.cursor).toEqual([0, 0]);
    expect(v.message).toMatch(/no encontrado/);
  });

  it('marcas con m y `', () => {
    expect(run('uno\ndos\ntres', 'lmajj`a').cursor).toEqual([0, 1]);
    expect(run('  uno\ndos\ntres', "llmajj'a").cursor).toEqual([0, 2]);
  });

  it('una marca sigue a su línea cuando se agregan, borran o unen otras; deshacer la devuelve', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1): `x` al final muestra dónde quedó la marca.
    for (const [text, keys, cursor, expected, at] of [
      ['uno\ndos\ntres', 'jmaggOcero<Esc>`ax', [0, 0], 'cero\nuno\nos\ntres', [2, 0]],
      ['uno\ndos\ntres', 'GmaggddG0`ax', [0, 0], 'dos\nres', [1, 0]],
      ['uno\ndos\ntres', 'jmakyyp`ax', [0, 0], 'uno\nuno\nos\ntres', [2, 0]],
      ['uno\ndos\ntres', 'jmakix<CR>y<Esc>gg`ax', [0, 0], 'x\nyuno\nos\ntres', [2, 0]],
      // Si su línea se borra, la marca se pierde: `` `a `` no mueve, y vuelve con `u`.
      ['uno\ndos\ntres', 'jmaddgg`ax', [0, 0], 'no\ntres', [0, 0]],
      ['uno\ndos\ntres', 'jmaddgg`aux`ax', [0, 0], 'uno\ns\ntres', [1, 0]],
      // Unida a la de arriba, va con su texto; en la sangría que `J` quita, queda en la unión.
      ['uno\ndos\ntres', 'jlmakJ0`ax', [0, 0], 'uno ds\ntres', [0, 5]],
      ['foo;\n    if', 'jllmakJ0`ax', [0, 0], 'foo;if', [0, 4]],
      ['uno\ndos\ntres', "jlmaggy'aP", [0, 0], 'uno\ndos\nuno\ndos\ntres', [0, 0]],
      // Una marca que se vuelve a poner no cambia la que guardó un paso de deshacer.
      ['uno\ndos\ntres', 'jmaix<Esc>Gmauu`ax', [0, 0], 'uno\nos\ntres', [1, 0]],
      ["uno\ndos", "maddu:'ad<CR>", [0, 0], 'dos', [0, 0]],
      ["uno\ndos", "jmaddP:'ad<CR>", [0, 0], 'dos\nuno', [0, 0]],
      ['uno dos\ntres\nfin', 'wvj<Esc>gg`<x', [0, 0], 'uno os\ntres\nfin', [0, 4]],
      ['uno dos\ntres\nfin', 'wvj<Esc>gg`>x', [0, 0], 'uno dos\ntre\nfin', [1, 2]],
    ] as const) {
      const v = run(text, keys, [...cursor]);
      expect([v.text, v.cursor], keys).toEqual([expected, at]);
    }
  });

  it("`` y '' vuelven a donde se estaba antes del último salto", () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1).
    for (const [text, keys, cursor, expected, at] of [
      ['uno\n  dos\ntres', 'lG``', [0, 1], 'uno\n  dos\ntres', [0, 2]],
      ['uno\n  dos\ntres', "lG''", [0, 1], 'uno\n  dos\ntres', [0, 0]],
      // Volver también es un salto: otro `` va de vuelta.
      ['uno\n  dos\ntres', 'lG````', [0, 1], 'uno\n  dos\ntres', [2, 0]],
      ['uno dos\nuno\nuno tres', '/tres<CR>``x', [0, 4], 'uno os\nuno\nuno tres', [0, 4]],
      ['f(a, (b))', '%``x', [0, 1], 'fa, (b))', [0, 1]],
      ['uno\n\ndos\n\ntres', '}}``x', [0, 1], 'uno\n\ndos\n\ntres', [1, 0]],
      ['uno dos uno', '*``x', [0, 2], 'un dos uno', [0, 2]],
      // `j`, `l` y `w` no son saltos; `m'` anota uno a mano.
      ['uno\ndos\ntres', "m'jl``x", [0, 1], 'uo\ndos\ntres', [0, 1]],
      ['uno', 'ly_x', [0, 0], 'uo', [0, 1]],
      ['uno\ndos\ntres', "Gd''", [1, 1], 'uno', [0, 0]],
      ['uno\ndos\ntres', ':3d<CR>``x', [0, 1], 'uo\ndos', [0, 1]],
      ['uno\ndos\nuno', ':%s/uno/a/<CR>``x', [1, 1], 'a\nds\na', [1, 1]],
      ['uno\ndos\nuno', 'jl:g/o/s/o/0/<CR>``x', [0, 0], 'un0\nds\nun0', [1, 1]],
      ['uno\ndos\ntres', 'Gl:g/o/d<CR>``x', [0, 0], 'tes', [0, 1]],
      ['a b\nc d\nfin', 'j:%s/ /\\r/<CR>:$<CR>``x', [0, 0], 'a\nb\n\nd\nfin', [2, 0]],
      ['uno\ndos\ntres', 'jxGu``x', [0, 1], 'uno\ndos\nres', [2, 0]],
    ] as const) {
      const v = run(text, keys, [...cursor]);
      expect([v.text, v.cursor], keys).toEqual([expected, at]);
    }
  });
});

describe('comandos de líneas enteras', () => {
  it(':m, :t, :j, :y, :pu, :d y :k trabajan con el rango, el registro y la cuenta', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1).
    const T = 'uno\n  dos\ntres\ncuatro';
    for (const [keys, cursor, expected, at] of [
      [':m0<CR>', [2, 2], 'tres\nuno\n  dos\ncuatro', [0, 0]],
      [':2m$<CR>', [2, 2], 'uno\ntres\ncuatro\n  dos', [3, 2]],
      [':1,2m+1<CR>u', [2, 2], 'uno\n  dos\ntres\ncuatro', [2, 2]],
      [':2,3m2<CR>', [0, 2], 'uno\n  dos\ntres\ncuatro', [0, 2]],
      [':2t0<CR>', [2, 2], '  dos\nuno\n  dos\ntres\ncuatro', [0, 2]],
      [':1,2co$<CR>', [2, 2], 'uno\n  dos\ntres\ncuatro\nuno\n  dos', [5, 2]],
      [':j<CR>', [0, 2], 'uno dos\ntres\ncuatro', [0, 0]],
      [':%j!<CR>', [2, 2], 'uno  dostrescuatro', [0, 0]],
      [':1j3<CR>', [2, 2], 'uno dos tres\ncuatro', [0, 0]],
      [':2,2j<CR>', [2, 2], 'uno\n  dos\ntres\ncuatro', [1, 2]],
      [':2y<CR>P', [2, 2], 'uno\n  dos\n  dos\ntres\ncuatro', [2, 2]],
      [':1,2y a<CR>:$pu a<CR>', [2, 2], 'uno\n  dos\ntres\ncuatro\nuno\n  dos', [5, 2]],
      ['yw:0pu<CR>', [2, 0], 'tres\nuno\n  dos\ntres\ncuatro', [0, 0]],
      ['yy:1pu!<CR>', [2, 0], 'tres\nuno\n  dos\ntres\ncuatro', [0, 0]],
      [':2d a 2<CR>"ap', [2, 0], 'uno\ncuatro\n  dos\ntres', [2, 2]],
      [':2k a<CR>:1m$<CR>`ax', [2, 0], '  os\ntres\ncuatro\nuno', [0, 2]],
      [':g/o/m0<CR>', [2, 0], 'cuatro\n  dos\nuno\ntres', [0, 0]],
      [':g/o/t.<CR>', [2, 0], 'uno\nuno\n  dos\n  dos\ntres\ncuatro\ncuatro', [6, 0]],
      [':g/o/m9<CR>', [2, 0], 'uno\n  dos\ntres\ncuatro', [0, 0]],
      ['Vj:m0<CR>gvd', [1, 0], 'uno\ncuatro', [0, 0]],
      [':m<CR>', [2, 2], 'uno\n  dos\ntres\ncuatro', [2, 2]],
    ] as const) {
      const v = run(T, keys, [...cursor]);
      expect([v.text, v.cursor], keys).toEqual([expected, at]);
    }
  });

  it(':g corre el comando desde su línea, con el rango que traiga', () => {
    for (const [text, keys, cursor, expected, at] of [
      ['uno\ndos\ntres', ':g/./norm x:foo<lt>CR><CR>', [0, 0], 'no\nos\nres', [2, 0]],
      ['uno\ndos\ntres\ncuatro', ':g/tres/1m$<CR>', [0, 0], 'dos\ntres\ncuatro\nuno', [3, 0]],
      ['uno\ndos\ntres\ncuatro', ':g/o/.t.<CR>', [0, 0], 'uno\nuno\ndos\ndos\ntres\ncuatro\ncuatro', [6, 0]],
      ['uno\ndos\ntres\ncuatro', ':g/o/.,+1d<CR>', [0, 0], 'tres\ncuatro', [1, 0]],
      ['uno\n  dos\ntres\ncuatro', ':v/uno/d<CR>u', [3, 2], 'uno\n  dos\ntres\ncuatro', [1, 2]],
      ['uno\ndos', ':,j<CR>', [0, 0], 'uno\ndos', [0, 0]],
      // `:` desde visual deja el cursor al principio de la selección.
      ['uno\n  dos\ntres', 'Vj:y<CR>p', [1, 2], 'uno\n  dos\n  dos\ntres\ntres', [2, 2]],
      ['uno\n  dos\ntres', 'vj:<Esc>x', [1, 3], 'uno\n  ds\ntres', [1, 3]],
    ] as const) {
      const v = run(text, keys, [...cursor]);
      expect([v.text, v.cursor], keys).toEqual([expected, at]);
    }
  });

  it('un error dice qué falta y corta el :g que lo corre', () => {
    expect(run('uno\ndos', ':m<CR>').message).toMatch(/después de qué línea/);
    expect(run('uno\ndos\ntres', ':1,2m1<CR>').message).toMatch(/adentro de sí mismo/);
    expect(run('uno', ':pu a<CR>').message).toBe('El registro a está vacío');
    expect(run('uno', ':d 0<CR>').message).toMatch(/mayor que cero/);
    expect(run('uno', ':yankear<CR>').message).toMatch(/No es un comando/);
    // La primera marcada falla: las demás no se corren.
    expect(run('uno\ndos', ':g/o/pu a<CR>').cursor).toEqual([0, 0]);
  });
});

describe('borrar, cambiar y copiar', () => {
  it('it y at toman un bloque de etiquetas, por dentro o entero', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1).
    const T = '<p id="x">Hi <b>yo</b> tu</p>\n<ul>\n  <li>uno</li>\n  <li></li>\n</ul> <br/> fin';
    for (const [text, keys, cursor, expected, at] of [
      [T, 'dit', [0, 3], '<p id="x"></p>\n<ul>\n  <li>uno</li>\n  <li></li>\n</ul> <br/> fin', [0, 10]],
      [T, 'dit', [0, 16], '<p id="x">Hi <b></b> tu</p>\n<ul>\n  <li>uno</li>\n  <li></li>\n</ul> <br/> fin', [0, 16]],
      [T, 'dat', [0, 16], '<p id="x">Hi  tu</p>\n<ul>\n  <li>uno</li>\n  <li></li>\n</ul> <br/> fin', [0, 13]],
      [T, 'd2it', [0, 16], '<p id="x"></p>\n<ul>\n  <li>uno</li>\n  <li></li>\n</ul> <br/> fin', [0, 10]],
      [T, 'd3it', [0, 16], T, [0, 16]],
      [T, 'dit', [1, 1], '<p id="x">Hi <b>yo</b> tu</p>\n<ul></ul> <br/> fin', [1, 4]],
      [T, 'dat', [4, 2], '<p id="x">Hi <b>yo</b> tu</p>\n <br/> fin', [1, 0]],
      [T, 'citdos<Esc>j.', [2, 0], '<p id="x">Hi <b>yo</b> tu</p>\n<ul>\n  <li>dos</li>\n  <li>dos</li>\n</ul> <br/> fin', [3, 8]],
      [T, 'vitd', [3, 4], '<p id="x">Hi <b>yo</b> tu</p>\n<ul>\n  <li>uno</li>\n  <li>/li>\n</ul> <br/> fin', [3, 6]],
      [T, 'vitd', [2, 7], '<p id="x">Hi <b>yo</b> tu</p>\n<ul>\n  <li></li>\n  <li></li>\n</ul> <br/> fin', [2, 6]],
      [T, 'vititd', [2, 7], '<p id="x">Hi <b>yo</b> tu</p>\n<ul>\n  \n  <li></li>\n</ul> <br/> fin', [2, 1]],
      [T, 'vatatd', [2, 7], '<p id="x">Hi <b>yo</b> tu</p>\n <br/> fin', [1, 0]],
      [T, 'dit', [4, 14], T, [4, 14]],
      [T, 'gUitx', [0, 16], '<p id="x">Hi <b>O</b> tu</p>\n<ul>\n  <li>uno</li>\n  <li></li>\n</ul> <br/> fin', [0, 16]],
      ['<a href=">">uno</a>', 'dit', [0, 14], '<a href="></a>', [0, 10]],
      ['<a>uno <br> dos</a>', 'dit', [0, 9], '<a></a>', [0, 3]],
      ['<a><a>x</a></a>', 'dit', [0, 1], '<a></a>', [0, 3]],
      ['<A>uno</a>', 'dit', [0, 4], '<A></a>', [0, 3]],
    ] as const) {
      const v = run(text, keys, [...cursor]);
      expect([v.text, v.cursor], `${keys} en ${text} desde ${cursor}`).toEqual([expected, at]);
    }
  });

  it('( y ) van de oración en oración, e is y as la toman, también en visual', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1).
    const T = 'Hola. Que tal?  Bien!\nNo se. (Si.) Fin\n\nOtro. Fin';
    for (const [keys, cursor, expected, at] of [
      [')x', [0, 0], 'Hola. ue tal?  Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 6]],
      ['5)x', [0, 0], 'Hola. Que tal?  Bien!\nNo se. (Si.) in\n\nOtro. Fin', [1, 13]],
      ['3)ix<Esc>2(', [0, 0], 'Hola. Que tal?  Bien!\nxNo se. (Si.) Fin\n\nOtro. Fin', [0, 6]],
      ['(x', [3, 8], 'Hola. Que tal?  Bien!\nNo se. (Si.) Fin\n\nOtro. in', [3, 6]],
      ['d)', [0, 2], 'HoQue tal?  Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 2]],
      ['d)', [3, 6], 'Hola. Que tal?  Bien!\nNo se. (Si.) Fin\n\nOtro. ', [3, 5]],
      ['c(Z<Esc>', [1, 3], 'Hola. Que tal?  Bien!\nZse. (Si.) Fin\n\nOtro. Fin', [1, 0]],
      ['dis', [0, 8], 'Hola.   Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 6]],
      ['das', [0, 8], 'Hola. Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 6]],
      ['das', [0, 18], 'Hola. Que tal?\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 13]],
      ['cisYa.<Esc>', [1, 9], 'Hola. Que tal?  Bien!\nNo se. Ya. Fin\n\nOtro. Fin', [1, 9]],
      ['d2as', [0, 0], 'Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 0]],
      ['dis', [2, 0], 'Hola. Que tal?  Bien!\nNo se. (Si.) Fin\nOtro. Fin', [2, 0]],
      ['das.', [0, 0], 'Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 0]],
      ['visisisd', [0, 0], '  Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 0]],
      ['vhasd', [1, 9], 'Hola. Que tal?  Bien!\nNo se..) Fin\n\nOtro. Fin', [1, 6]],
      ['visd', [0, 14], 'Hola. Que tal?Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 14]],
      ['Visd', [0, 7], 'Hola.   Bien!\nNo se. (Si.) Fin\n\nOtro. Fin', [0, 6]],
      ['Vjasd', [0, 7], '\nOtro. Fin', [0, 0]],
      ['9)gUisx', [0, 0], 'Hola. Que tal?  Bien!\nNo se. (Si.) Fin\n\nOtro. IN', [3, 6]],
      ['99)', [0, 0], T, [0, 0]],
      ['gUisx', [1, 3], 'Hola. Que tal?  Bien!\nO SE. (Si.) Fin\n\nOtro. Fin', [1, 0]],
    ] as const) {
      const v = run(T, keys, [...cursor]);
      expect([v.text, v.cursor], `${keys} desde ${cursor}`).toEqual([expected, at]);
    }
  });

  it('( y ) no se quedan pegadas donde ya termina una oración, y fallan si no hay tantas', () => {
    for (const [text, keys, cursor, expected, at] of [
      ['Uno. Dos.\nTres.', 'd9)', [0, 0], 'Uno. Dos.\nTres.', [0, 0]],
      ['Hola. Fin. ', '4)x', [0, 0], 'ola. Fin. ', [0, 0]],
      ['Uno.\n]', 'dis', [1, 0], ']', [0, 0]],
      ['Uno.\n]', 'visd', [1, 0], '\n]', [0, 0]],
    ] as const) {
      const v = run(text, keys, [...cursor]);
      expect([v.text, v.cursor], keys).toEqual([expected, at]);
    }
  });

  it('gu, gU y g~ dejan el cursor donde empieza el rango, aunque se amplíe a líneas enteras', () => {
    for (const [text, keys, cursor, expected, at] of [
      ['uno\n  dos', 'jlgUkx', [0, 2], 'UN\n  DOS', [0, 1]],
      ['  foo += bar\nfoo foo', 'jgU#x', [0, 2], '  OO += BAR\nFOo foo', [0, 2]],
    ] as const) {
      const v = run(text, keys, [...cursor]);
      expect([v.text, v.cursor], keys).toEqual([expected, at]);
    }
  });

  it('* y # son un movimiento: con un operador, en visual y, con g, dentro de otra palabra', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1).
    const T = 'foobar foo\nfoo x foo(1)\nfin foo';
    for (const [keys, cursor, expected, at, mode] of [
      ['wg*', [0, 0], T, [1, 0], 'normal'],
      ['wg#', [0, 0], T, [0, 0], 'normal'],
      ['wd*', [0, 0], 'foobar \nfoo x foo(1)\nfin foo', [0, 6], 'normal'],
      ['jd#', [0, 0], 'foobar \nfoo x foo(1)\nfin foo', [0, 6], 'normal'],
      ['wc*Z<Esc>', [0, 0], 'foobar Z\nfoo x foo(1)\nfin foo', [0, 7], 'normal'],
      ['wd*u', [0, 0], T, [0, 7], 'normal'],
      ['jV*d', [0, 0], 'foobar foo\nfin foo', [1, 0], 'normal'],
      ['wv#d', [0, 0], 'foobar oo', [0, 7], 'normal'],
      ['w>*', [0, 0], '    foobar foo\nfoo x foo(1)\nfin foo', [0, 4], 'normal'],
      ['wv*', [0, 0], T, [1, 0], 'visual'],
    ] as const) {
      const v = run(T, keys, [...cursor]);
      expect([v.text, v.cursor, v.mode], keys).toEqual([expected, at, mode]);
    }
  });

  it('gJ une sin tocar los espacios, y gp y gP dejan el cursor después de lo puesto', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1).
    for (const [text, keys, cursor, expected, at] of [
      ['uno\n  dos\ntres', 'gJ', [0, 0], 'uno  dos\ntres', [0, 3]],
      ['uno\n  dos\ntres', '3gJ', [0, 0], 'uno  dostres', [0, 8]],
      ['uno\ndos\ntres', 'gJ.', [0, 0], 'unodostres', [0, 6]],
      ['uno\ndos\ntres', 'jgJu', [0, 0], 'uno\ndos\ntres', [1, 0]],
      ['uno\ndos', 'G$gJx', [0, 0], 'uno\ndo', [1, 1]],
      ['uno\ndos\ntres', 'VjjgJ', [0, 1], 'unodostres', [0, 6]],
      ['uno\ndos\ntres', 'yyjgp', [0, 1], 'uno\ndos\nuno\ntres', [3, 0]],
      ['uno\ndos\ntres', 'yyjgPx', [0, 1], 'uno\nuno\nos\ntres', [2, 0]],
      ['uno\ndos\ntres', 'yygpx.', [0, 1], 'uno\nuno\ns\ntres', [2, 0]],
      ['uno\ndos\ntres', 'yyGgpix<Esc>', [0, 0], 'uno\ndos\ntres\nxuno', [3, 0]],
      ['uno dos', 'ywgp', [0, 0], 'uuno no dos', [0, 5]],
      ['uno dos', 'yw2gPx', [0, 0], 'uno uno no dos', [0, 8]],
      ['uno\ndos\ntres', 'yyjVgp', [0, 0], 'uno\nuno\ntres', [2, 0]],
      ['uno dos tres', 'ywwvegpx', [0, 0], 'uno uno tres', [0, 8]],
      // En visual, `gP` cambia el registro como `p`; solo `P` lo deja como estaba.
      ['uno dos tres', 'yiwwvegPwviwp', [0, 0], 'uno uno dos', [0, 10]],
      ['uno dos tres', 'yiwwvePwviwp', [0, 0], 'uno uno uno', [0, 10]],
      // `J` en visual sobre la última línea no une nada y deja el cursor al principio de la selección.
      ['uno\ndos tres', 'vJ', [1, 4], 'uno\ndos tres', [1, 4]],
      // La cuenta de `p` en visual por líneas también repite un bloque.
      ['ab\ncd\nef', '<C-v>jyjV2p', [0, 0], 'ab\na\nc\na\nc\nef', [1, 0]],
      ['uno\ndos', '<C-v>jlyVjgpx', [0, 0], 'un\nd', [1, 0]],
      // `.` de un `J` por caracteres sin nada que unir vuelve al principio de lo que seleccionó.
      ['uno\ndos', 'vjJ.', [0, 0], 'uno dos', [0, 0]],
      ['uno\ndos', 'vjgJ.', [0, 0], 'unodos', [0, 0]],
      // Un registro vacío no mueve el cursor.
      ['\nuno', 'yiwjgpx', [0, 0], '\nno', [1, 0]],
    ] as const) {
      const v = run(text, keys, [...cursor]);
      expect([v.text, v.cursor], keys).toEqual([expected, at]);
    }
  });

  it('los operadores de mayúsculas dobles dejan el cursor donde Vim', () => {
    // Como `oap->start`: lo primero entre el cursor y el primer no blanco de la última línea. Cada caso, comparado con
    // Vim 9.1.
    for (const [text, keys, expected, cursor] of [
      ['a.B,c;D', 'wgugu', 'a.b,c;d', [0, 0]],
      ['a.B,c;D', 'wgUgU', 'A.B,C;D', [0, 0]],
      ['a.B,c;D', 'wg~g~', 'A.b,C;d', [0, 0]],
      ['   a.B,c;D', '^lgugu', '   a.b,c;d', [0, 3]],
      ['   a.B,c;D', '^lgUU', '   A.B,C;D', [0, 3]],
      ['   a.B,c;D', 'lg~~', '   A.b,C;d', [0, 1]],
      ['a.B\n  x.Y', 'j$gugu', 'a.B\n  x.y', [1, 2]],
      // Con un conteo, el cursor queda donde estaba: va antes que la última línea.
      ['a.B,c;D\nx.Y', 'w2gugu', 'a.b,c;d\nx.y', [0, 1]],
      ['a.B\n  x.Y\nzZ', 'j$k2gUgU', 'A.B\n  X.Y\nzZ', [0, 2]],
    ] as const) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
    expect(run('a.B,c;D', 'wguw').cursor).toEqual([0, 1]);
  });
  it('x, X, dd y D', () => {
    expect(run('hola', 'x').text).toBe('ola');
    expect(run('hola', '3x').text).toBe('a');
    expect(run('hola', 'X', [0, 2]).text).toBe('hla');
    expect(run('a\nb\nc', 'dd').text).toBe('b\nc');
    expect(run('a\nb\nc', '2dd').text).toBe('c');
    expect(run('a\nb\nc', 'jdd').cursor).toEqual([1, 0]);
    expect(run('a\nb\nc', 'Gdd').cursor).toEqual([1, 0]);
    expect(run('solo', 'dd').text).toBe('');
    expect(run('hola mundo', 'wD').text).toBe('hola ');
  });

  it('un doble con cuenta en la última línea falla sin tocar nada, como en Vim (#197)', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1): `cursor_down` falla si ya está en la última línea; desde otra, la
    // cuenta que se pasa del final llega hasta el final.
    const cases: [string, string, Pos, string, Pos, string][] = [
      ['uno dos tres', '2dd', [0, 0], 'uno dos tres', [0, 0], 'normal'],
      ['uno\ndos', '3dd', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      ['uno\ndos', 'd2d', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      ['  uno\n  dos', '2dd', [1, 4], '  uno\n  dos', [1, 4], 'normal'],
      ['uno\ndos', '2cc', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      ['uno\ndos', '2S', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      ['uno\ndos', '2>>', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      ['uno\ndos', '2gUU', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      ['uno\ndos', '2g~~', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      // `2yy` y `2Y` no copian: el `p` que sigue no tiene qué poner.
      ['uno\ndos', '2yyp', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      ['uno\ndos', '2Yp', [1, 0], 'uno\ndos', [1, 0], 'normal'],
      // Una cuenta de 1 sí corre, y desde otra línea la cuenta de más llega al final.
      ['uno\ndos', '1dd', [1, 0], 'uno', [0, 0], 'normal'],
      ['uno\ndos', '3dd', [0, 0], '', [0, 0], 'normal'],
      // `2.` repite `dd` con la cuenta nueva, y falla igual.
      ['a\nb\nc\nd', 'ddG2.', [0, 0], 'b\nc\nd', [2, 0], 'normal'],
      // La falla corta la macro: el `x` que seguía no corre.
      ['ab\ncd\nef\ngh', 'qq2ddxqj@q', [0, 0], 'f\ngh', [1, 0], 'normal'],
    ];
    for (const [text, keys, cursor, expected, at, mode] of cases) {
      const v = run(text, keys, cursor);
      expect(v.text, `${text} ${keys}`).toBe(expected);
      expect(v.cursor, `${text} ${keys}`).toEqual(at);
      expect(v.mode, `${text} ${keys}`).toBe(mode);
    }
  });

  it('x al final de la línea deja el cursor en el último carácter', () => {
    const v = run('abc', '$x');
    expect(v.text).toBe('ab');
    expect(v.cursor).toEqual([0, 1]);
  });

  it('dw, de, db, d$, d0 y d^', () => {
    expect(run('uno dos tres', 'dw').text).toBe('dos tres');
    expect(run('uno dos tres', 'de').text).toBe(' dos tres');
    expect(run('uno dos tres', 'db', [0, 4]).text).toBe('dos tres');
    expect(run('uno dos tres', 'd$', [0, 4]).text).toBe('uno ');
    expect(run('uno dos tres', 'd0', [0, 4]).text).toBe('dos tres');
    expect(run('  uno dos', 'd^', [0, 6]).text).toBe('  dos');
    expect(run('uno dos tres', 'd2w').text).toBe('tres');
    expect(run('uno dos tres', '2dw').text).toBe('tres');
  });

  it('dw en la última palabra de la línea no se come el salto de línea', () => {
    expect(run('uno dos\ntres', 'wdw').text).toBe('uno \ntres');
    expect(run('uno\ndos', 'dw').text).toBe('\ndos');
    // Con cuenta, solo el último salto se queda en su línea: los de antes cruzan (comparado con Vim 9.1).
    const cases: [string, string, string, Pos][] = [
      ['  foo\nbar baz', 'wd2w', '  baz', [0, 2]],
      ['foo bar  \nbaz qux', 'wd2w', 'foo qux', [0, 4]],
      ['a b\nc d\ne', 'd3w', 'd\ne', [0, 0]],
      ['a b\nc d\ne f', 'w2d2w', 'a f', [0, 2]],
      ['a b\nc d', 'wy2wP', 'a b\nc b\nc d', [0, 2]],
      ['foo bar  \nbaz', 'wd2w', 'foo ', [0, 3]],
      // Desde una línea vacía, la borra entera; y una línea de solo blancos no cuenta como palabra.
      ['a\n\nb c', 'jd2w', 'a\nc', [1, 0]],
      ['a\n   \nb', 'dw', '\n   \nb', [0, 0]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it('dj, dk, dG y dgg trabajan por líneas', () => {
    expect(run('a\nb\nc\nd', 'jdj').text).toBe('a\nd');
    expect(run('a\nb\nc\nd', 'jjdk').text).toBe('a\nd');
    expect(run('a\nb\nc\nd', 'jdG').text).toBe('a');
    expect(run('a\nb\nc\nd', 'jjdgg').text).toBe('d');
    expect(run('a\nb', 'jdj').text).toBe('a\nb');
  });

  it('d} borra el párrafo entero si empieza en su primera columna', () => {
    expect(run('uno\ndos\n\ntres', 'd}').text).toBe('\ntres');
    expect(run('uno\ndos\n\ntres', 'ld}').text).toBe('u\n\ntres');
  });

  it('dt, df, dT y dF', () => {
    expect(run('foo(bar, baz)', 'dt(').text).toBe('(bar, baz)');
    expect(run('foo(bar, baz)', 'df(').text).toBe('bar, baz)');
    expect(run('foo(bar, baz)', 'dF(', [0, 7]).text).toBe('foo, baz)');
    expect(run('foo(bar, baz)', 'dT(', [0, 7]).text).toBe('foo(, baz)');
  });

  it('cw cambia hasta el final de la palabra, sin el blanco', () => {
    const v = run('uno dos', 'cwtres<Esc>');
    expect(v.text).toBe('tres dos');
    expect(v.mode).toBe('normal');
    expect(v.cursor).toEqual([0, 3]);
    expect(run('uno dos', 'c2wx<Esc>').text).toBe('x');
    expect(run('a b', 'cwz<Esc>', [0, 0]).text).toBe('z b');
    expect(run('uno  dos', 'cw-<Esc>', [0, 3]).text).toBe('uno-dos');
  });

  it('cc y S conservan la sangría; C cambia hasta el final', () => {
    expect(run('    let x = 1;', 'ccreturn;<Esc>').text).toBe('    return;');
    expect(run('a\nb', 'Sz<Esc>').text).toBe('z\nb');
    expect(run('let x = 1;', 'fxCy = 2;<Esc>').text).toBe('let y = 2;');
    expect(run('hola', 'sH<Esc>').text).toBe('Hola');
  });

  it('objetos de texto: iw, aw, i", a", i(, a(, i{, ip', () => {
    expect(run('uno dos tres', 'diw', [0, 5]).text).toBe('uno  tres');
    expect(run('uno dos tres', 'daw', [0, 5]).text).toBe('uno tres');
    expect(run('uno dos', 'daw', [0, 5]).text).toBe('uno');
    expect(run('say("hola mundo")', 'ci"chao<Esc>', [0, 7]).text).toBe('say("chao")');
    expect(run('say("hola mundo")', 'ci"chao<Esc>').text).toBe('say("chao")');
    expect(run('x = "a" + y', 'da"', [0, 5]).text).toBe('x = + y');
    expect(run('f(a, g(b), c)', 'di(', [0, 2]).text).toBe('f()');
    expect(run('f(a, g(b), c)', 'di(', [0, 7]).text).toBe('f(a, g(), c)');
    expect(run('f(a, g(b), c)', 'da(', [0, 7]).text).toBe('f(a, g, c)');
    expect(run('v[1, 2]', 'ci]0<Esc>', [0, 3]).text).toBe('v[0]');
    expect(run('fn main() {\n    a();\n    b();\n}', 'jdi{').text).toBe('fn main() {\n}');
    expect(run('fn main() {\n    a();\n}', 'jci{c();<Esc>').text).toBe('fn main() {\n    c();\n}');
    expect(run('a\nb\n\nc', 'dip').text).toBe('\nc');
    expect(run('a\nb\n\nc', 'dap').text).toBe('c');
    expect(run('{ x }', 'ci{ y <Esc>', [0, 2]).text).toBe('{ y }');
  });

  it('ci" sin comillas en la línea no hace nada', () => {
    const v = run('sin comillas', 'ci"');
    expect(v.text).toBe('sin comillas');
    expect(v.mode).toBe('normal');
  });

  it('yy, yw, p y P', () => {
    expect(run('a\nb', 'yyp').text).toBe('a\na\nb');
    expect(run('a\nb', 'yyjP').text).toBe('a\na\nb');
    expect(run('a\nb', 'yy3p').text).toBe('a\na\na\na\nb');
    expect(run('uno dos', 'yw$p').text).toBe('uno dosuno ');
    expect(run('ab', 'xp').text).toBe('ba');
    expect(run('a\nb\nc', 'ddp').text).toBe('b\na\nc');
    expect(run('uno dos', 'yiwP', [0, 4]).text).toBe('uno dosdos');
  });

  it('registros con nombre, el de solo lectura 0 y el agujero negro', () => {
    expect(run('uno\ndos', '"ayyj"ap').text).toBe('uno\ndos\nuno');
    expect(run('uno\ndos', 'yyjdd"0P').text).toBe('uno\nuno');
    expect(run('uno\ndos', 'yyj"_ddP').text).toBe('uno\nuno');
    expect(run('a\nb\nc', '"ayyj"Ayy"ap').text).toBe('a\nb\na\nb\nc');
  });

  it('>> y << sangran con cuatro espacios', () => {
    expect(run('a\nb', '>>').text).toBe('    a\nb');
    expect(run('a\nb', '2>>').text).toBe('    a\n    b');
    expect(run('a\nb', '>j').text).toBe('    a\n    b');
    expect(run('      a', '<<').text).toBe('  a');
  });

  it('~, g~, gu, gU y r', () => {
    expect(run('hola', '~~').text).toBe('HOla');
    expect(run('hola mundo', 'gUiw').text).toBe('HOLA mundo');
    expect(run('HOLA MUNDO', 'guu').text).toBe('hola mundo');
    expect(run('Hola', 'g~~').text).toBe('hOLA');
    expect(run('hola', 'rH').text).toBe('Hola');
    expect(run('hola', '4r-').text).toBe('----');
    expect(run('hola', '5r-').text).toBe('hola');
  });

  it('J une líneas con un espacio', () => {
    const v = run('uno\n   dos\ntres', 'J');
    expect(v.text).toBe('uno dos\ntres');
    expect(v.cursor).toEqual([0, 3]);
    expect(run('a\nb\nc', '3J').text).toBe('a b c');
    expect(run('a\n\nc', 'J').text).toBe('a\nc');
  });

  it('J mira el final del trozo anterior y solo cuenta como blanco el espacio y el tab, como do_join (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Tras una línea vacía, el espacio se pone aunque la línea ya termine en uno:
    // `do_join` mira el último carácter del trozo que acaba de unir, y uno vacío no tiene.
    const cases: [string, string, string, Pos][] = [
      ['a \n\nb', '3J', 'a  b', [0, 2]],
      ['a\t\n\nb', '3J', 'a\t b', [0, 2]],
      ['a \n  \nb', '3J', 'a  b', [0, 2]],
      ['a \n\n\nb', '4J', 'a  b', [0, 2]],
      [' \n\nb', '3J', '  b', [0, 1]],
      ['a \n\nb\n\nc', '5J', 'a  b c', [0, 4]],
      ['a \n\nb', 'VGJ', 'a  b', [0, 2]],
      ['a \n\nb', ':%j<CR>', 'a  b', [0, 0]],
      // Lo que no cambia: un `J` por vez, una primera línea vacía, un `)` y lo que queda vacío.
      ['a \n\nb', 'JJ', 'a b', [0, 2]],
      ['\n\nb', '3J', 'b', [0, 0]],
      ['a \n\n)b', '3J', 'a )b', [0, 2]],
      ['a \n\n', '3J', 'a ', [0, 1]],
      // `\s` de Vim es solo espacio y tab: un espacio duro, uno ideográfico o un `\f` no se quitan ni evitan el espacio.
      ['a\n\u00a0b', 'J', 'a \u00a0b', [0, 1]],
      ['a\u00a0\nb', 'J', 'a\u00a0 b', [0, 2]],
      ['a\n\u3000b', 'J', 'a \u3000b', [0, 1]],
      ['a\n\fb', 'J', 'a \fb', [0, 1]],
      ['a\f\nb', 'J', 'a\f b', [0, 2]],
      ['a\u00a0\n\nb', '3J', 'a\u00a0 b', [0, 2]],
      ['a\n \u00a0b', 'J', 'a \u00a0b', [0, 1]],
      ['a\n\u00a0b', 'VjJ', 'a \u00a0b', [0, 1]],
      ['a\n\u00a0b', ':j<CR>', 'a \u00a0b', [0, 0]],
      ['a\n\u00a0b', 'gJ', 'a\u00a0b', [0, 1]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('J y :j ponen dos espacios tras un punto, un ! o un ?, como do_join con joinspaces (#207)', () => {
    // Lo esperado sale de `loop.py vim`: Vim trae `joinspaces` y su `cpoptions` no tiene la `j`, así que tras `.`, `!` o
    // `?` el espacio es doble. Si el trozo ya termina en un espacio, `do_join` mira el carácter de antes y suma uno solo.
    const cases: [string, string, string, Pos][] = [
      ['a!\nb', 'J', 'a!  b', [0, 2]],
      ['a.\nb', 'J', 'a.  b', [0, 2]],
      ['a?\nb', 'J', 'a?  b', [0, 2]],
      ['a.\n  b', 'J', 'a.  b', [0, 2]],
      ['a. \nb', 'J', 'a.  b', [0, 3]],
      ['. \nb', 'J', '.  b', [0, 2]],
      ['😀.\nb', 'J', '😀.  b', [0, 3]],
      // Las marcas combinantes van con su carácter base, como en `do_join`.
      ['a.\u0301\nb', 'J', 'a.\u0301  b', [0, 3]],
      ['a.\u0301 \nb', 'J', 'a.\u0301  b', [0, 4]],
      ['a!\u20dd\nb', 'J', 'a!\u20dd  b', [0, 3]],
      ['a \u0301\nb', 'J', 'a \u0301b', [0, 3]],
      ['\u0301\nb', 'J', '\u0301 b', [0, 1]],
      ['a.\nb\nc', '3J', 'a.  b c', [0, 5]],
      ['a. \n\nb', '3J', 'a.  b', [0, 3]],
      ['a.\nb', 'VjJ', 'a.  b', [0, 2]],
      ['a.\nb.\nc', ':%j<CR>', 'a.  b.  c', [0, 0]],
      ['a!\nb', ':j<CR>', 'a!  b', [0, 0]],
      ['a.\nb', ':normal J<CR>', 'a.  b', [0, 2]],
      ['a.\nb\nc\nd', 'J.j', 'a.  b c\nd', [1, 0]],
      ['a!\nb\nc', 'Jj.', 'a!  b\nc', [1, 0]],
      ['a.\nb', 'Ju', 'a.\nb', [0, 0]],
      ['a.\nb', 'Ju<C-r>', 'a.  b', [0, 0]],
      // Lo que no cambia: dos espacios ya puestos, un tab, otro signo, un `)`, una línea vacía en medio y `gJ` o `:j!`.
      ['a.  \nb', 'J', 'a.  b', [0, 4]],
      ['a.\t\nb', 'J', 'a.\tb', [0, 3]],
      ['😀 \nb', 'J', '😀 b', [0, 3]],
      ['a,\nb', 'J', 'a, b', [0, 2]],
      ['a.)\nb', 'J', 'a.) b', [0, 3]],
      ['a"\nb', 'J', 'a" b', [0, 2]],
      ['a.\n)b', 'J', 'a.)b', [0, 2]],
      ['a.\n\nb', '3J', 'a. b', [0, 2]],
      ['a.\nb', 'gJ', 'a.b', [0, 2]],
      ['a!\nb', ':j!<CR>', 'a!b', [0, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('rehacer un J que une líneas vacías vuelve a la línea donde se unió, como u_undoredo (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `u_save` guarda desde la línea del `J`, así que `<C-r>` vuelve al cursor de
    // antes del cambio aunque esa línea quede igual: antes el motor buscaba la primera línea distinta y caía más abajo.
    const cases: [string, string, string, Pos][] = [
      ['\n\n\n', '3Ju<C-r>', '\n', [0, 0]],
      ['\n\n\n', 'VjjJu<C-r>', '\n', [0, 0]],
      ['a\n\n\n', '3Ju<C-r>', 'a\n', [0, 0]],
      ['a\n\n\n', 'VjjJu<C-r>', 'a\n', [0, 0]],
      ['\n\n\n', 'Ju<C-r>', '\n\n', [0, 0]],
      ['\n\n\n', 'gJgJu<C-r>', '\n', [0, 0]],
      ['\n\n\n', ':1,3j<CR>u<C-r>', '\n', [0, 0]],
      ['\n\n\n', 'Vjj:j<CR>u<C-r>', '\n', [0, 0]],
      ['\n\n\n\n', 'j3Ju<C-r>', '\n\n', [1, 0]],
      ['x\n\n\n\n', 'j3Ju<C-r>', 'x\n\n', [1, 0]],
      ['\n\n\n\n\n', 'jj3Jggu<C-r>', '\n\n\n', [2, 0]],
      // Dentro de `:normal`, de una macro o de insertar, igual.
      ['\n\n\n', ':normal 3J<CR>u<C-r>', '\n', [0, 0]],
      ['a\n\n\n\nb', ':%normal J<CR>u<C-r>', 'a\n\nb', [0, 0]],
      ['\n\n\n\n\n', 'qqJq@qu<C-r>', '\n\n\n', [0, 0]],
      ['\n\n\n', 'i<C-o>3J<Esc>u<C-r>', '\n', [0, 0]],
      ['\n\n\n\n\n', ':g/^$/j<CR>u<C-r>', '\n\n', [0, 0]],
      // La columna es la del cursor de antes del `J`, y moverse antes de `u` no cambia nada.
      ['ab\n\n\n', '$3Ju<C-r>', 'ab\n', [0, 1]],
      ['ab\n\n\n', '$3Juu<C-r>', 'ab\n', [0, 1]],
      ['  a\n\n\n', 'l3Ju<C-r>', '  a\n', [0, 1]],
      ['\n\n\n', '3Jjku<C-r>', '\n', [0, 0]],
      ['\n\n\n', '3JGu<C-r>', '\n', [0, 0]],
      // Lo que ya coincidía: la línea del `J` cambia, o el último `J` vacía el texto.
      ['a\n\n\nb', '3Ju<C-r>', 'a\nb', [0, 0]],
      ['\n\n\n', '3J.u<C-r>', '', [0, 0]],
      ['\n\n\n', ':%s/\\n//<CR>u<C-r>', '', [0, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('rehacer un dd, o, p, :d, :t o :m sobre líneas iguales vuelve a la primera que guardó, como u_undoredo (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Cada cambio guarda desde su primera línea (`u_save`): la que borra `dd` o `:d`,
    // la que agrega `o`, `O`, `p`, `P`, `:t` o un Enter, y la de destino de `:m` hacia arriba. Si esas líneas son iguales a
    // las de al lado, buscar la primera distinta caía más abajo, y `<C-r>` no volvía al cursor de antes del cambio.
    const cases: [string, string, string, Pos][] = [
      ['\n\n\n', 'jddu<C-r>', '\n\n', [1, 0]],
      ['\n\n\n', 'kddGu<C-r>', '\n\n', [0, 0]],
      ['\nb\n\n\n\n', '2j2ddu<C-r>', '\nb\n\n', [2, 0]],
      ['\n\n', ':d<CR>u<C-r>', '\n', [0, 0]],
      ['\n\n\n', 'k:d<CR>Gu<C-r>', '\n\n', [0, 0]],
      ['\n\n\n\n', 'o<Esc>ku<C-r>', '\n\n\n\n\n', [0, 0]],
      ['\n\n\n', 'jo<Esc>2ku<C-r>', '\n\n\n\n', [1, 0]],
      ['\n\n\n\n', 'O<Esc>wu<C-r>', '\n\n\n\n\n', [0, 0]],
      ['\n\n\n\na', 'jjO<Esc>ku<C-r>', '\n\n\n\n\na', [2, 0]],
      ['a\n\n', 'A<CR><Esc>2ku<C-r>', 'a\n\n\n', [0, 0]],
      ['b\n  x\na\nb', 'yjPu<C-r>', 'b\n  x\nb\n  x\na\nb', [0, 0]],
      ['  x\na', 'yjP$u<C-r>', '  x\na\n  x\na', [0, 0]],
      ['\n\n', 'jyjpggu<C-r>', '\n\n\n\n', [1, 0]],
      ['\n', 'yy3pGu<C-r>', '\n\n\n\n', [0, 0]],
      ['a\na\na', 'yyPjju<C-r>', 'a\na\na\na', [0, 0]],
      ['\n\n\n\n', 'yypjjuu<C-r><C-r>', '\n\n\n\n\n', [0, 0]],
      ['\n\n\n\n', 'jjddo<Esc>ku<C-r>', '\n\n\n\n', [2, 0]],
      ['\n\nb\n\na', ':t0<CR>2ku<C-r>', '\n\n\nb\n\na', [0, 0]],
      ['\na\n\n\nab cd', '2j:t.<CR>Gugg<C-r>', '\na\n\n\n\nab cd', [2, 0]],
      // `:m` hacia arriba guarda primero el destino, con las líneas que entran: `<C-r>` vuelve al cursor si cae ahí.
      ['\n\n\n\n\n', ':3,4j|u<CR>:6m0<CR>u<C-r>', '\n\n\n\n\n', [0, 0]],
      ['\n\n\n\n\n', 'G:m0<CR>Gu<C-r>', '\n\n\n\n\n', [0, 0]],
      // Dentro de `:normal` y de una macro, igual.
      ['b\na\n\n\na', ':2,3normal o<CR>ju<C-r>', 'b\na\n\n\n\n\na', [1, 0]],
      ['b\na\n\na\n', 'k:normal dd<CR>yjP2kuj<C-r>', 'a\n\na\n\na\n', [0, 0]],
      ['\n\n\n\n', 'jqqddq@qGu<C-r>', '\n\n', [1, 0]],
      // Lo que ya coincidía: `:m` hacia abajo con líneas distintas.
      ['a\nb\nc', ':1m$<CR>u<C-r>', 'b\nc\na', [0, 0]],
      // Frontera: una línea de `:` con varios comandos (`|`) no junta lo guardado por cada uno, como hace Vim con una
      // entrada por `u_save`; queda como antes.
      ['b\n\nb\n\nb\n', '2G:5t5|2d<CR>3Gu<C-r>', 'b\nb\n\nb\nb\n', [1, 0]],
      ['b\n\n\n', '4G:>|2d<CR>6Gu<C-r>', 'b\n\n', [2, 0]],
      ['a\nx\na\n\n', '3G:4m0|5t$<CR>u3G<C-r>', '\na\nx\na\n\n', [0, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('rehacer un :m o un :t vuelve al cursor de antes del comando, no al que deja u (uh_cursor, #207)', () => {
    // Lo esperado sale de `loop.py vim`. `:m` y `:t` guardan (`u_save`) sin mover el cursor, así que el `uh_cursor` del paso
    // es el de antes de `:`. El paso guardaba en su lugar dónde lo deja `u` (`exUndoAt`), y `<C-r>` decidía con ese.
    // `:d`, `:j`, `:s` y `:>` llevan antes el cursor a su rango: ahí los dos coinciden, y no cambian.
    const cases: [string, string, string, Pos][] = [
      ['x\nx\nx\nx\nx', 'G:1,2m4<CR>ggu<C-r>', 'x\nx\nx\nx\nx', [4, 0]],
      ['a\nb\nc\nd\ne', '4G:1,2m4<CR>Guu<C-r>', 'c\nd\na\nb\ne', [3, 0]],
      ['a\nb\nc\nd\ne', '4G:2m4<CR>ku<C-r>', 'a\nc\nd\nb\ne', [3, 0]],
      ['\n\n\n\n\n', 'G:2,3m$<CR>u<C-r>', '\n\n\n\n\n', [5, 0]],
      ['a\n\nb\n\nc\n', '3G:1m3<CR>wu<C-r>', '\nb\na\n\nc\n', [2, 0]],
      ['  a\nb\n  c\nd\ne\nf', '2j:4m1<CR>uu<C-r>', '  a\nd\nb\n  c\ne\nf', [2, 0]],
      ['a\n\nb\n\nc\n', 'w:2,3m0<CR>ju<C-r>', '\nb\na\n\nc\n', [1, 0]],
      // `:t`, con la columna de antes si vuelve a su línea.
      ['a\nb\nc\nd\ne', '3G:5t1<CR>3Gu<C-r>', 'a\ne\nb\nc\nd\ne', [2, 0]],
      ['a\n\nb\n\nc\n', 'j:t0<CR>kuu<C-r>', '\na\n\nb\n\nc\n', [1, 0]],
      ['ab cd\nef\n\ngh\nij kl\nm', 'G:2t4<CR>juu<C-r>', 'ab cd\nef\n\ngh\nef\nij kl\nm', [5, 0]],
      ['  a\nb\n  c\nd\ne\nf', 'k:t$<CR>ggu<C-r>', '  a\nb\n  c\nd\ne\nf\n  a', [6, 2]],
      ['  a\nb\n  c\nd\ne\nf', '4G:1,2t5<CR>Gu<C-r>', '  a\nb\n  c\nd\ne\n  a\nb\nf', [5, 2]],
      // En una línea con `|`, el del primer comando.
      ['a\n\nb\n\nc\n', ':1t$|m0<CR>u<C-r>', 'a\na\n\nb\n\nc\n', [0, 0]],
      ['a\n\nb\n\nc\n', 'j:4m0|5t$<CR>wu<C-r>', '\na\n\nb\nc\n\nc', [1, 0]],
      ['a\nb\nc\nd\ne', '2j:3,4m1|2d<CR>$u<C-r>', 'a\nd\nb\ne', [2, 0]],
      // Y la primera línea que guardó, aunque el comando siguiente la deje igual a la de abajo.
      ['Q\na\nb\nc\nd\ne', '4G:3t0|s/./Q/<CR>ju<C-r>', 'Q\nQ\na\nb\nc\nd\ne', [0, 0]],
      // Un paso que en neto no cambia líneas vuelve a la que guardó, no al cursor de antes.
      ['a\nb\nc\nd\ne\nf', 'gg:t$|d<CR>u<C-r>', 'a\nb\nc\nd\ne\nf', [5, 0]],
      ['a\nb\nc\nd\ne\nf', ':1t$|$d<CR>2u2<C-r>', 'a\nb\nc\nd\ne\nf', [5, 0]],
      // Los que llevan el cursor a su rango, como antes.
      ['\n\n\n\n\n', ':2,3j<CR>$uu<C-r>', '\n\n\n\n', [1, 0]],
      ['\n\n\n\n\n', 'gg:2,3d<CR>gguu<C-r>', '\n\n\n', [1, 0]],
      ['  a\nb\n  c\nd\ne\nf', '3G:s/./Z/<CR>2ju<C-r>u<C-r>', '  a\nb\nZ c\nd\ne\nf', [2, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('rehacer un :m vuelve a la línea que elige Vim con las dos entradas de do_move (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `do_move` guarda primero donde entran las líneas (`u_save(dest, dest + 1)`) y
    // después de donde salen, y `<C-r>` las rehace en ese orden: el cursor de antes vuelve si cae en las que entran o al
    // lado (o, hacia abajo, en la primera que sale o la de encima); si no, va a la primera que entró, contada antes de
    // borrar las de origen. Antes se iba a la primera línea que cambió del texto entero.
    const cases: [string, string, string, Pos][] = [
      // Hacia abajo: la fila del destino, aunque ahí ya esté otra línea.
      ['a\n\nb\n\nc\n', 'G:1m3<CR>u<C-r>', '\nb\na\n\nc\n', [3, 0]],
      ['\na\ne\n  c\nx\n', '3G:1m5<CR>Gu<C-r>', 'a\ne\n  c\nx\n\n', [5, 0]],
      // Hacia arriba: la primera que entró, aunque el cursor de antes quedara en las líneas que cambiaron.
      ['a\ne\nx\ne', '3Gw:3m0<CR>Gu<C-r>', 'x\na\ne\ne', [0, 0]],
      ['\n  c\n\ne', '4G:4m1<CR>Gu<C-r>', '\ne\n  c\n', [1, 0]],
      ['x\na\ne\nb', '4G$:4m0<CR>ku<C-r>', 'b\nx\na\ne', [0, 0]],
      ['\ne\nx\n  c\na\n\nb', '6G:7m2<CR>ggu<C-r>', '\ne\nb\nx\n  c\na\n', [2, 0]],
      ['a\nb\nc\nd\ne\nf', '5G:2m0<CR>u<C-r>', 'b\na\nc\nd\ne\nf', [0, 0]],
      // Al final (`$`), la primera que entró queda pasada la última: Vim la trae a la última y, si cae a una fila del
      // cursor de antes, vuelve a la de él.
      ['\nx\nx', '2G:1,2m3<CR>u<C-r>', 'x\n\nx', [1, 0]],
      ['b\nb\nb\n  c\n  c\n\n', '2G:5m7<CR>j2u2<C-r>', 'b\nb\nb\n  c\n\n\n  c', [6, 2]],
      ['x\na\n  c\n\na', '1Gw:1,3m5<CR>gguu<C-r>', '\na\nx\na\n  c', [4, 2]],
      ['a\nb\nc\nd\ne\nf', '3G:1m$<CR>u<C-r>', 'b\nc\nd\ne\nf\na', [5, 0]],
      // Con el cursor llevado por un rango sin cambio antes del `:m`, cuenta ese (`uh_cursor` es el del `u_save`).
      ['a\nb\nc\nd\ne\nf', ':5|1m3<CR>u<C-r>', 'b\nc\na\nd\ne\nf', [4, 0]],
      // Si el paso junta más que ese `:m` (una macro con cuenta, `@:`, otro comando que guarda después), decide como antes.
      ['e\ne\n\nx\n  c', '2Gqa:.-1m.+1<CR>q2@au<C-r>', 'e\ne\n\n  c\nx', [2, 0]],
      ['e\n  c\nx\n\na\n  c', '2Gqa:1m.+1<CR>xq2@au<C-r>', '\n\n  \na\n\n  c', [2, 0]],
      ['a\n\na\na\nx', ':.-1m.+1<CR>2@:u<C-r>.', 'a\n\na\na\nx', [1, 0]],
      ['b\na\ne\nx\ne\n\nb', 'qa:.-1m5<CR>:.+1m2<CR>q@a@@u<C-r>', 'a\nb\ne\nx\ne\n\nb', [2, 0]],
      ['\n\n  c\na\nab cd\ne', 'j:1m3|norm x<CR>u<C-r>', '\n  c\n\na\nab cd\ne', [1, 0]],
      ['a\nb\nc\nd\ne\nf', 'gg:5m$|1t0|1d<CR>u<C-r>', 'a\nb\nc\nd\nf\ne', [0, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('rehacer un cambio de varias entradas sigue cada una, como u_undoredo, y no compara con el cambio entero (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `u_undoredo` rehace las entradas de la primera a la última, y una que queda más
    // arriba que la fila ya elegida decide otra vez: el cursor de antes vuelve si cae en ella o justo al lado; si no, va a
    // su primera línea que cambia. Antes se comparaba el cursor con el cambio entero, que abarca más.
    const cases: [string, string, string, Pos][] = [
      // Una línea de `:` con `|`: cuenta la entrada más alta, no el cambio entero.
      ['ab cd\nef\n\ngh\nij kl\nm', '5G:5t0|co4<CR>u<C-r>', 'ij kl\nab cd\nef\n\nij kl\ngh\nij kl\nm', [0, 0]],
      ['b\n  c\nb\n\ne', '2G:3d|.t0<CR>u<C-r>', '\nb\n  c\n\ne', [0, 0]],
      ['b\nx\na\nb\n\n  c\na', 'jj:.+1t3|4co5<CR>u<C-r>', 'b\nx\na\nb\nb\nb\n\n  c\na', [2, 0]],
      ['  c\nab cd\ne\n  c\nab cd\nab cd\ne', 'G:1t4|3d<CR>ggu<C-r>', '  c\nab cd\n  c\n  c\nab cd\nab cd\ne', [4, 0]],
      ['x\nx\nab cd\na', ':1,3t.|.-1co2<CR>ggu<C-r>', 'x\nx\nx\nx\nab cd\nx\nab cd\na', [0, 0]],
      // Una entrada que solo borra no decide. Pasada la última línea, la fila vuelve a la última y, si queda justo debajo
      // del cursor de antes, a la de él.
      ['x\nab cd\ne\na', '3G:2,3co4|1d<CR>u<C-r>', 'ab cd\ne\na\nab cd\ne', [4, 0]],
      ['x\nab cd\ne\na', '3G:2,3co4|2,3d<CR>u<C-r>', 'x\na\nab cd\ne', [2, 0]],
      // Una macro con cuenta, `@a@@` o `:g`: cada paso de adentro es una entrada.
      ['\n\n\n\n', 'ggqa:1,3co3<CR>5GqG2@au<C-r>', '\n\n\n\n\n\n\n\n\n\n\n\n\n', [3, 0]],
      ['a\ne\ne\n', 'jjqaO<Esc>kddq5G3@aGu<C-r>', '\n\n\n', [1, 0]],
      ['a\nb\n\ne\na\nx', 'kqa:4co2<CR>q5G2@au<C-r>', 'a\nb\ne\n\ne\n\ne\na\nx', [2, 0]],
      ['b\nb\nb\ne\ne\nb', 'qaP2Gddqjj3@aggu<C-r>', 'b\ne\nb\ne\nb', [1, 0]],
      ['  c\ne\na\nab cd\ne\n\na', 'qaO<Esc>2Gddpqjj2@auu<C-r><C-r>', '\n\n  c\ne\na\n\nab cd\ne\n\na', [2, 2]],
      ['e\nb\ne\ne', 'ggqa:.-1co.-1|.-1t2<CR>Gq@a@@uu<C-r><C-r>', 'e\ne\ne\ne\ne\nb\ne\ne\ne\ne', [2, 0]],
      ['b\n  c\ne\na\nab cd\n  c', '3Gqa:t0<CR>qqb3G@ayypqgg2@bggu<C-r>', '  c\n  c\ne\ne\n  c\n  c\ne\nb\n  c\ne\na\nab cd\n  c', [0, 2]],
      // Una macro que empieza con `:m`: su primera entrada solo inserta, y decide aunque la línea quede igual.
      ['ef\nab cd\nx\na\na', 'qa:m0<CR>:s/./Q/<CR>:.t.+1<CR>q3G@a@@u<C-r>', 'Qf\nQf\nQf\nQf\nab cd\nx\na\na', [0, 0]],
      ['a\nef\n  c\nab cd', 'jqa:m0<CR>dd:.t.+1<CR>q2G@a@@u<C-r>', 'a\na\na\nab cd', [0, 0]],
      ['ab cd\nx\ne\n\nb\ne', '3G:g/e/t0<CR>ggu<C-r>', 'e\ne\nab cd\nx\ne\n\nb\ne', [0, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('rehacer una línea de : con un :j sigue también la entrada del J, como do_join (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `do_join` guarda una sola entrada desde la línea del `J`, con `newsize` 1, y borra
    // las que une sin guardarlas aparte. Antes, un `J` en la línea de `:` hacía que `<C-r>` comparara con el cambio entero.
    const cases: [string, string, string, Pos][] = [
      ['x\nx\nx', '1G:3,3t1|3j|j<CR>u<C-r>', 'x\nx\nx x', [0, 0]],
      ['\n\nb\nb', '3G:co0|3j!|3,4j<CR>u<C-r>', 'b\n\nb b', [0, 0]],
      ['ef\ne\n  c\nb\n', '4G:.j|co0<CR>u<C-r>', 'b\nef\ne\n  c\nb', [0, 0]],
      ['b\nx\nef\ne\ne', '4G:3t0|4j<CR>Gu<C-r>', 'ef\nb\nx\nef e\ne', [0, 0]],
      ['e\nb\na', '1G:3,3s/./Q/|1j<CR>Gu<C-r>', 'e b\nQ', [0, 0]],
      ['b\n\na\nb\nef', '2G:1t4|5j|1d<CR>u<C-r>', '\na\nb\nb ef', [3, 0]],
      ['  c\n\nb\nab cd\n', '3G:3t4|1j<CR>u<C-r>', '  c\nb\nab cd\nb\n', [4, 0]],
      ['e\ne\ne\nef\na', '4G:.j 3|4co1<CR>u<C-r>', 'e\nef a\ne\ne\nef a', [1, 0]],
      ['ef\nab cd\ne\ne', '3G:j!|1j!<CR>u<C-r>', 'efab cd\nee', [0, 0]],
      ['\n\n  c\nef', '2G:4co2|d|1j<CR>ggu<C-r>', '\n  c\nef', [1, 0]],
      ['e\na\nb\nef\nb\na', '4G:5j 3|2j<CR>Gu<C-r>', 'e\na b\nef\nb a', [1, 0]],
      ['ef\ne\nb\ne\nx\ne', '5G:.co2|6j 3<CR>u<C-r>', 'ef\ne\nx\nb\ne\nx e', [2, 0]],
      // Unir líneas vacías deja la línea igual: la entrada del `J` no cambia ninguna y no decide.
      ['ab cd\n\n\n', '3G:co4|2j 3<CR>u<C-r>', 'ab cd\n\n', [2, 0]],
      // Un `:j` de más de 32 líneas sigue siendo una entrada: si cada línea que une sumara la suya, pasarían el tope.
      ['  c\n\nb\na\nab cd\n\na\nb\nb\nx\na\na\nx\na\n\nb\n  c\ne\nx\nx\nb\ne\na\nx\n  c\nb\nb\nb\nx\nx\nb\nx\na\n\nx\nab cd\ne\nb', '38G:5,38j|2j<CR>Gu<C-r>', '  c\nb\na\nab cd a b b x a a x a b c e x x b e a x c b b b x x b x a x ab cd e b', [1, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('rehacer una línea de : con un :m sigue sus dos entradas, como do_move (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `do_move` guarda primero donde entran las líneas (ninguna vieja, `n` nuevas) y
    // después de donde salen (`newsize` 0). Antes, un `:m` en una línea con `|` hacía que `<C-r>` comparara con el cambio
    // entero.
    const cases: [string, string, string, Pos][] = [
      ['ef\n  c\nab cd\ne\ne\nef\n(z', '7G:4j|m0<CR>u<C-r>', 'e e\nef\n  c\nab cd\nef\n(z', [0, 0]],
      ['(z\n  c\n(z\na\nb\nab cd\nef', '6G:j|6m0<CR>u<C-r>', 'ab cd ef\n(z\n  c\n(z\na\nb', [0, 0]],
      ['(z\nef\ne', '3G:j|1,2m$|1co.<CR>u<C-r>', 'e\n(z\nef\ne', [2, 0]],
      ['  c\nx y\n  c\nef', '4G:3m0|2d|.co$<CR>2Gu<C-r>', '  c\nx y\nef\nx y', [0, 2]],
      ['x\nef\nx\nab cd\nef\nx\n  c', '5G:7m.|m0|4j!<CR>Gu<C-r>', '  c\nx\nef\nxab cd\nef\nx', [0, 2]],
      ['b\ne\nx\nb', '1G:4,4j!|m0|4,4j<CR>u<C-r>', 'b\nb\ne\nx', [0, 0]],
      ['(z\ne\nef\n\nb\nef\nef', '5G:1,2m4|5,5m0<CR>u<C-r>', 'b\nef\n\n(z\ne\nef\nef', [0, 0]],
      ['ab cd\nef\nx\na\nx y\na', '3G:j!|3m0<CR>2Gu<C-r>', 'xa\nab cd\nef\nx y\na', [0, 0]],
      ['\n  c\nef\nx y\n(z\nab cd\nx', '1G:5m7|t-1<CR>ggu<C-r>', '\n  c\nef\nx y\nab cd\nx\n(z\n(z', [6, 0]],
      ['a\nb\nef\n\nx y', '3G:1m0|3m$|co$<CR>Gu<C-r>', 'a\nb\n\nx y\nef\nef', [5, 0]],
      ['x\n  c\nb\nx y\n(z', '2G:5j|3m4|1d<CR>2Gu<C-r>', '  c\nx y\nb\n(z', [3, 0]],
      ['b\nab cd\nx\ne\n  c', '4G:5m0|3s/./Q/|j!<CR>Gu<C-r>', '  c\nb\nQb cdx\ne', [0, 2]],
      ['ab cd\ne\n  c\nb\n(z', '5G:4m2|1,3t-1<CR>u<C-r>', 'ab cd\ne\nab cd\ne\nb\nb\n  c\n(z', [2, 0]],
      ['e\n  c\nef\na\n\nx y\nab cd', '6G:5m6|.d<CR>u<C-r>', 'e\n  c\nef\na\nx y\nab cd', [5, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('deshacer una línea de : con | sigue sus entradas de la última a la primera, como u_undoredo (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `u` deshace las entradas al revés de como se guardaron, con la misma regla que
    // `<C-r>` y el tamaño que vuelve: el cursor de antes si cae en una o justo al lado, o su primera línea que cambia.
    // Antes, `u` dejaba el cursor donde lo dejaba el primer comando de la línea.
    const cases: [string, string, Pos][] = [
      ['ab cd\nef\n\na\nef\n  c', '6G:.m0|+1m-1<CR>u', [2, 0]],
      ['a\n\na\nef\nx y', '5G:-1m1|.m5<CR>ggu', [1, 0]],
      ['e\ne\nx\nb\nx', '3G:4d|1m1|+1s/./Q/<CR>Gu', [1, 0]],
      ['b\nab cd\na\n(z', '3G:+1m1|+1m0<CR>Gu', [2, 0]],
      ['(z\n\n  c\nef\n\nef', '3G:2,5m0|-1d|-1m4<CR>u', [2, 2]],
      ['(z\n  c\n', '2G:+1co$|.j|m1<CR>u', [1, 2]],
      ['\n(z\n(z\n', '3G:4co$|-1j|3,3s/./Q/<CR>u', [2, 0]],
      ['b\nab cd\nx\ne\n  c', '5G:.d|s/./Q/|3,3s/./Q/<CR>u', [2, 0]],
      ['e\n\ne\nb', '2G:+1t3|1,3d|2co$<CR>u', [1, 0]],
      ['x y\n(z\nx y\nx y\na', '5G:-1co$|3s/./Q/<CR>ggu', [2, 0]],
      ['a\nx\n(z\nef', '1G:+1co$|-1d|3,3t0<CR>Gu', [0, 0]],
      // Pasada la última línea, la fila es la última, en su primer carácter que no es blanco.
      ['e\n  c\n\n\nb\n  c', '2G:$m0|co$<CR>ggu', [5, 2]],
      // Rehacer y deshacer otra vez vuelve a dejarlo ahí.
      ['\n(z\nx y\nx y\n(z\ne', '3G:-1t0|3t3<CR>ggu<C-r>u', [2, 0]],
      ['x\nb\nef', '1G:-1t2|t.|t0<CR>u<C-r>u', [0, 0]],
      ['x\n  c\nb\nab cd\n\n\n  c', '6G:1co$|-1j<CR>u<C-r>u', [5, 0]],
      ['\ne\nb\nx\n  c\nab cd', '3G:s/./Q/|m1|-1d<CR>ggu<C-r>u', [0, 0]],
      ['ef\nb\nab cd\nx y\na\nef', '6G:m0|m4<CR>2Gu<C-r>u', [0, 0]],
      ['e\na\n  c\n  c\nb\n(z\n', '7G:.m$|.m0|-1d<CR>ggu<C-r>u', [0, 0]],
      // Un `:g` guarda desde la línea donde corre, y un texto que queda vacío se deshace aparte: siguen como antes.
      ['e\nx y\n\ne\nx\na\n(z', '1G:g/a/s/./Q/|g/^$/d<CR>Guu', [5, 0]],
      ['\nef\ne', '3G:d|d|d<CR>u', [2, 0]],
    ];
    for (const [text, keys, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, text, cursor, 'normal']);
    }
  });

  it('rehacer: una entrada de una línea en la fila que otra ya guardó se junta con ella, como u_savecommon (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `:s` guarda su línea y `:d` de la misma no guarda otra vez: queda una entrada que
    // borra y no decide. Con una entrada aparte, `<C-r>` iba a la fila del `:s`.
    const cases: [string, string, string, Pos][] = [
      ['e\n  c\nef\na\n\nx y\nab cd', '6G:5m6|3s/./Q/|.d<CR>u<C-r>', 'e\n  c\na\nx y\n\nab cd', [5, 0]],
      ['e\n  c\nef\na\n\nx y\nab cd', '6G:7t7|3s/./Q/|.d<CR>u<C-r>', 'e\n  c\na\n\nx y\nab cd\nab cd', [5, 0]],
      ['e\n  c\nef\na\n\nx y\nab cd', '6G:3t3|3s/./Q/|.d<CR>u<C-r>', 'e\n  c\nef\na\n\nx y\nab cd', [3, 0]],
      // Sin nada más que decida, la última entrada va a su fila.
      ['e\n  c\nef\na\n\nx y\nab cd', '6G:3s/./Q/|.d<CR>u<C-r>', 'e\n  c\na\n\nx y\nab cd', [2, 0]],
      // Si entre las dos cambió el número de líneas, no se juntan.
      ['e\n  c\nef\na\n\nx y\nab cd', '6G:3s/./Q/|5m6|.d<CR>u<C-r>', 'e\n  c\nQf\na\nx y\nab cd', [2, 0]],
      ['x\n  c\n\na\na', '1G:.d|1d|2,2co$<CR>Gu<C-r>', '\na\na\na', [0, 0]],
      // Dos `:s` en la misma línea son una entrada: su línea cambió (de «e» a «Q») aunque la segunda la deje igual.
      ['x y\ne\n  c\nx y', '4G:1m3|1s/./Q/|1s/./Q/<CR>u<C-r>', 'Q\n  c\nx y\nx y', [0, 0]],
      // Con otra en medio, la vieja que se junta pasa a ser la última, del tamaño que deja este cambio.
      ['e\n(z\ne\na', '3G:4t4|1s/$//|2s/./R/|1s/^/QQ/<CR>u<C-r>', 'QQe\nRz\ne\na\na', [0, 0]],
      ['e\n(z\ne\na', '3G:4t4|1s/$//|2s/./R/|1d<CR>u<C-r>', 'Rz\ne\na\na', [2, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([JSON.stringify(text), keys, v.text, v.cursor, v.mode]).toEqual([JSON.stringify(text), keys, out, cursor, 'normal']);
    }
  });

  it('Ctrl-a y Ctrl-x suman y restan', () => {
    expect(run('x = 41;', '<C-a>').text).toBe('x = 42;');
    expect(run('x = 41;', '10<C-x>').text).toBe('x = 31;');
    expect(run('n = -1', '2<C-a>').text).toBe('n = 1');
  });
});

describe('C con cuenta en una línea vacía (#199)', () => {
  it('con cuenta, C es c$ hasta otra línea aunque esta esté vacía: en la última, falla y queda en normal', () => {
    // Lo esperado sale de `loop.py vim`: `2C` falla en la última línea, así que la `a` que sigue agrega.
    const cases: [string, string, Pos, string, Pos][] = [
      ['', '2Cab<Esc>', [0, 0], 'b', [0, 0]],
      ['x\n', '2Cab<Esc>', [1, 0], 'x\nb', [1, 0]],
      ['\nx', '2Cab<Esc>', [0, 0], 'ab', [0, 1]],
      ['\nxy\nz', '2Cab<Esc>', [0, 0], 'ab\nz', [0, 1]],
      ['\nx', '3Cab<Esc>', [0, 0], 'ab', [0, 1]],
      ['', '2Cab<Esc>.', [0, 0], 'bb', [0, 1]],
      // Sin cuenta (o con 1), sigue entrando a insertar en la línea vacía.
      ['', 'Cab<Esc>', [0, 0], 'ab', [0, 1]],
      ['', '1Cab<Esc>', [0, 0], 'ab', [0, 1]],
    ];
    for (const [text, keys, from, out, cursor] of cases) {
      const v = run(text, keys, from);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, out, cursor, 'normal']);
    }
    const v = run('', '2C');
    expect(v.mode).toBe('normal');
  });
});

describe('la búsqueda como movimiento (d/patrón<CR>)', () => {
  // Cada caso, comparado con Vim 9 (`vim -u NONE`): el texto y el cursor quedan iguales.
  const cases: [string, string, string, [number, number]][] = [
    ['uno dos tres cuatro', 'd/tres<CR>', 'tres cuatro', [0, 0]],
    ['uno dos\ntres cuatro', 'wd/cua<CR>', 'uno cuatro', [0, 4]],
    ['uno dos tres cuatro', 'c/tres<CR>X <Esc>', 'X tres cuatro', [0, 1]],
    ['uno dos tres cuatro', 'y/tres<CR>P', 'uno dos uno dos tres cuatro', [0, 7]],
    // Hacia atrás, sin el carácter del cursor; y una búsqueda que da la vuelta también va hacia atrás.
    ['uno dos tres cuatro', '$d?dos<CR>', 'uno o', [0, 4]],
    ['uno dos tres cuatro', 'wd/uno<CR>', 'dos tres cuatro', [0, 0]],
    ['uno dos tres', '$y?dos<CR>P', 'uno dos tredos tres', [0, 10]],
    // La cuenta va a la enésima coincidencia, esté antes o después del operador.
    ['a1 b1 a2 b2 a3', 'd2/a<CR>', 'a3', [0, 0]],
    ['a1 b1 a2 b2 a3', '2d/a<CR>', 'a3', [0, 0]],
    ['uno dos tres cuatro', 'c2/s<CR>Z<Esc>', 'Zs cuatro', [0, 0]],
    // Exclusivo: si termina en la columna 0 de otra línea, termina al final de la anterior (y si empezaba al
    // principio del texto de su línea, es por líneas).
    ['uno\ndos\ntres', 'd/tres<CR>', 'tres', [0, 0]],
    ['uno dos\ntres', 'wd/tres<CR>', 'uno \ntres', [0, 3]],
    ['uno\ndos\ntres', 'jd?uno<CR>', 'dos\ntres', [0, 0]],
    // Sin patrón, el de la última búsqueda; y el patrón es una expresión de Vim.
    ['uno dos tres dos', '/dos<CR>0d/<CR>', 'dos tres dos', [0, 0]],
    ['a.b a.b', 'd/\\.<CR>', '.b a.b', [0, 0]],
    ['x a/b', 'd/a\\/b<CR>', 'a/b', [0, 0]],
    ['uno dos tres', '"ad/tres<CR>$"ap', 'tresuno dos ', [0, 11]],
    ['uno dos tres', 'gU/tres<CR>', 'UNO DOS tres', [0, 0]],
    ['uno dos tres', '>/tres<CR>', '    uno dos tres', [0, 4]],
    // Lo que no se encuentra, o se cancela con Esc o borrando todo, no hace nada: lo que sigue es un comando nuevo.
    ['uno dos tres', 'd/zzz<CR>', 'uno dos tres', [0, 0]],
    ['uno dos tres', '3d/zz<CR>x', 'no dos tres', [0, 0]],
    ['uno dos tres', 'd/tr<Esc>x', 'no dos tres', [0, 0]],
    ['uno dos tres', 'd/tr<BS><BS><BS>x', 'no dos tres', [0, 0]],
    // `.` repite con el mismo patrón, aunque después se haya buscado otro; `u` deshace todo de una vez.
    ['x a x a x a x', 'd/a<CR>.', 'a x a x', [0, 0]],
    ['a x b y a x b y', 'd/x<CR>/b<CR>.', 'x x b y', [0, 2]],
    ['uno dos tres cuatro', 'c/tres<CR>X <Esc>w.', 'X X tres cuatro', [0, 3]],
    ['x a x a x a x', 'd/a<CR>.u', 'a x a x a x', [0, 0]],
    ['uno dos tres', 'wd/tres<CR>u', 'uno dos tres', [0, 4]],
    ['uno dos tres', 'c/tres<CR>X <Esc>u', 'uno dos tres', [0, 0]],
    ['a x a x a x', 'qqd/x<CR>q@q', 'x a x', [0, 0]],
  ];
  it('borra, cambia y copia hasta lo encontrado, como Vim', () => {
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it('en el modo visual, la búsqueda lleva la selección hasta lo encontrado', () => {
    expect(run('uno dos tres cuatro', 'v/tres<CR>d').text).toBe('res cuatro');
    expect(run('uno dos tres cuatro', '$v?dos<CR>d').text).toBe('uno ');
    expect(run('uno\ndos\ntres', 'V/tres<CR>d').text).toBe('');
    // Esc en la línea de comandos vuelve al modo visual, con la selección de antes.
    expect(run('uno dos tres', 'v/dos<Esc>d').text).toBe('no dos tres');
  });

  it('sin operador, la cuenta también va a la enésima coincidencia, en normal y en visual', () => {
    // Comparado con Vim 9.1; `n` sigue de a una.
    const cases: [string, string, string, Pos][] = [
      ['uno x dos x tres x', '2/x<CR>', 'uno x dos x tres x', [0, 10]],
      ['uno x dos x tres x', '$2?x<CR>', 'uno x dos x tres x', [0, 4]],
      ['uno x dos x tres x', '4/x<CR>', 'uno x dos x tres x', [0, 4]],
      ['uno x dos x tres x', '2/x<CR>n', 'uno x dos x tres x', [0, 17]],
      ['uno x dos x tres x', '2/x<CR>/dos<CR>', 'uno x dos x tres x', [0, 6]],
      ['uno x dos x tres x', 'v2/x<CR>d', ' tres x', [0, 0]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it(':normal descarta el operador que quedó esperando su búsqueda: la siguiente es una búsqueda sola', () => {
    for (const keys of [':normal d/x<CR>/tres<CR>', ':normal c/x<CR>/tres<CR>', ':normal d/x<CR>v/tres<CR><Esc>']) {
      const v = run('uno dos tres cuatro', keys);
      expect(v.text, keys).toBe('uno dos tres cuatro');
      expect(v.cursor, keys).toEqual([0, 8]);
      expect(v.mode, keys).toBe('normal');
    }
  });

  it('mientras se escribe el patrón, la línea de comandos lo muestra', () => {
    const v = run('uno dos', 'd/do');
    expect(v.mode).toBe('cmdline');
    expect(v.cmdline).toBe('/do');
  });
});

describe('objetos de texto con cuenta', () => {
  // Cada caso, comparado con Vim 9.1 (`vim -u NONE`). Además se comparó una tanda generada de 937 (aw, iw, aW, ip,
  // ap, i(, a(, i[ y a[, con cuentas de 1 a 3, desde cada columna de textos con puntuación, sangría, líneas vacías y
  // tildes): difería `i(` fuera de todo paréntesis (Vim 9.1 busca el siguiente), que ya está, y falta `ip` con cuenta
  // sobre una selección por líneas (Vim la extiende).
  const cases: [string, string, string, [number, number]][] = [
    // Palabras: con `aw`, cada una con sus blancos; con `iw`, palabras y blancos cuentan por uno. Cruzan líneas.
    ['uno dos tres cuatro', 'd2aw', 'tres cuatro', [0, 0]],
    ['uno dos tres cuatro', '2daw', 'tres cuatro', [0, 0]],
    ['uno dos tres cuatro', 'wc2iwX<Esc>', 'uno Xtres cuatro', [0, 4]],
    ['uno dos tres cuatro', 'wd3iw', 'uno  cuatro', [0, 4]],
    ['uno dos tres', 'wc2awX<Esc>', 'unoX', [0, 3]],
    ['uno dos tres cuatro', 'y2awP', 'uno dos uno dos tres cuatro', [0, 7]],
    ['uno dos tres cuatro', '2yawP', 'uno dos uno dos tres cuatro', [0, 7]],
    ['a b c d e', 'd3aW', 'd e', [0, 0]],
    ['a.b c.d e', 'd2aW', 'e', [0, 0]],
    ['a.b c.d e', 'd2aw', 'b c.d e', [0, 0]],
    ['uno dos\ntres cuatro', 'wd2aw', 'uno cuatro', [0, 4]],
    ['uno dos\ntres', 'wd2iw', 'uno ', [0, 3]],
    ['uno\nfoo bar', 'd2aw', 'bar', [0, 0]],
    ['uno.\nfoo bar', 'fod2aw', '\nfoo bar', [0, 0]],
    // Sin cuenta también cambian dos cosas: `daw` no se lleva la sangría, y sobre una línea vacía borra líneas enteras.
    ['  uno', 'wdaw', '  ', [0, 1]],
    ['uno dos\n\nfoo', 'jdaw', 'uno dos', [0, 0]],
    ['a\n\n\nb c', '0d2iw', '\nb c', [0, 0]],
    // Si no hay tantas, no hace nada, pero el cursor queda donde llegó buscándolas (y lo que sigue parte de ahí).
    ['uno dos tres cuatro', '$d2aw', 'uno dos tres cuatro', [0, 18]],
    ['uno dos tres cuatro', 'd9aw', 'uno dos tres cuatro', [0, 18]],
    ['  foo(bar) baz\n\nqux  quux', 'jj0llllc2awX<Esc>', '  foo(bar) baz\n\nqux  qux', [2, 7]],
    // Paréntesis: el que encierra al que encierra; sin tantos, nada.
    ['f(a(b)c)', 'fbd2i(', 'f()', [0, 2]],
    ['f(a(b)c)', 'fbd2a(', 'f', [0, 0]],
    ['f(a(b)c)', 'fbd3i(', 'f(a(b)c)', [0, 4]],
    ['f(a(b)c)', 'fbc2i(X<Esc>', 'f(X)', [0, 2]],
    ['f((a)(b))', 'fbd2i(', 'f()', [0, 2]],
    ['x {a [b {c} d] e}', 'fcd2i{', 'x {}', [0, 3]],
    // Sobre un `)`, el par es el suyo (antes salía el de afuera).
    ['f(a(b(c)d)e)', '0llllllldi(', 'f(a(b()d)e)', [0, 6]],
    ['f(a(b(c)d)e)', '0lllllllda(', 'f(a(bd)e)', [0, 5]],
    ['f(a(b(c)d)e)', '0llllllld2i(', 'f(a()e)', [0, 4]],
    // Fuera de todo paréntesis, Vim 9.1 busca el siguiente que abre, también en otra línea. Con cuenta, cada vez el
    // siguiente desde el anterior (adentro o al lado, no el de afuera); un `)` suelto antes lo empareja y no cuenta.
    ['foo(bar) x', 'di(', 'foo() x', [0, 4]],
    ['foo(bar) x', 'da(', 'foo x', [0, 3]],
    ['foo(bar) x', 'ci(Z<Esc>', 'foo(Z) x', [0, 4]],
    ['foo(bar) x', 'yi(P', 'foo(barbar) x', [0, 6]],
    ['foo x\nbar(baz)', 'di(', 'foo x\nbar()', [1, 4]],
    ['foo x\n  bar{baz}', 'di{', 'foo x\n  bar{}', [1, 6]],
    ['foo x[1] (y)', 'di[', 'foo x[] (y)', [0, 6]],
    ['x f(\n  a\n)', 'di(', 'x f(\n)', [1, 0]],
    // Lo de adentro en varias líneas, como `current_block`: si el `(` termina su línea, empieza en la siguiente, y si el
    // `)` tiene delante solo sangría, termina antes de ella; el resto se ajusta como un movimiento exclusivo.
    ['x f(\n  a)', 'jdi(', 'x f(\n)', [1, 0]],
    ['f(\n  a,\n  b) x', 'jdi(', 'f(\n) x', [1, 0]],
    ['f(\n  a, b)', 'jci(Z<Esc>', 'f(\nZ)', [1, 0]],
    ['f(a\n  ) x', 'lldi(', 'f(\n  ) x', [0, 1]],
    ['  g(\n    a\n  ) x', 'jdi(', '  g(\n  ) x', [1, 2]],
    ['  g(\n    a\n  ) x', 'jci(Z<Esc>', '  g(\n    Z\n  ) x', [1, 4]],
    ['{\n\ta\n\t} x', 'jldi{', '{\n\t} x', [1, 1]],
    ['f(\n  a)', 'jllyi(P', 'f(\n  a  a)', [1, 2]],
    ['f(\n\n  )', 'ldi(', 'f(\n  )', [1, 2]],
    // Adentro solo hay blancos o nada: no se borra nada, y `ci(` escribe al principio de la línea del `)`.
    ['f(\n  \n  )', 'jdi(', 'f(\n  \n  )', [1, 0]],
    ['f(\n)', 'lci(Z<Esc>', 'f(\nZ)', [1, 0]],
    ['f(\n  a\n)', 'jvi(d', 'f(\n)', [1, 0]],
    // En visual, si el `)` tiene sangría delante y el `(` no termina su línea, un `a(` siguiente agranda al par de afuera.
    ['x(a\n  g()\n  ) x', 'llvi(a(d', 'x x', [0, 1]],
    ['f(a(b)c)', 'd2i(', 'f(a()c)', [0, 4]],
    ['f(a(b)c)', 'd2a(', 'f(ac)', [0, 3]],
    ['f(a(b)c)', 'd3i(', 'f(a(b)c)', [0, 0]],
    ['x f(a) g(b)', 'd2i(', 'x f(a) g(b)', [0, 0]],
    ['x) f(a)', 'di(', 'x) f(a)', [0, 0]],
    ['x) f(a)', 'ldi(', 'x) f()', [0, 5]],
    ['x (f(a)', 'lldi(', 'x (f(a)', [0, 2]],
    ['foo(bar) x', '$di(', 'foo(bar) x', [0, 9]],
    ['f(a) g(b)', 'di(w.', 'f() g()', [0, 6]],
    // El cierre se busca como `%`: un `)` entre comillas no cierra (la apertura se busca sin mirar las comillas).
    ['x f(")") y', 'di(', 'x f() y', [0, 4]],
    ['f(")", g("x")) y', 'da(', 'f y', [0, 1]],
    ["f(')') x", 'di(', 'f() x', [0, 2]],
    // `\(` no es un paréntesis que `i(` busque, ni para abrir ni para cerrar.
    ['x( a\\()', '5|di(', 'x()', [0, 2]],
    ['(")" \\)x""x', 'lvi(d', '()" \\)x""x', [0, 1]],
    ['x \\(a (c)', 'di(', 'x \\(a ()', [0, 7]],
    ['f("\\")") y', 'di(', 'f() y', [0, 2]],
    // Sobre un `\(`, Vim avanza una columna antes de buscar: no toma el `(` que lo sigue.
    ['\\(()a', 'ldi(', '\\(()a', [0, 1]],
    ['\\((  ()', 'l2di(', '\\((  ()', [0, 1]],
    ['"\\(")()"', 'lldi(', '"\\(")()"', [0, 2]],
    // Una línea con un número impar de comillas detrás de otra que termina en `\` (ya andaba; que no se rompa).
    ['\\\\\n(\'"b)b', 'jdi(', '\\\\\n()b', [1, 1]],
    // Comillas: `2i"` se lleva las comillas, sin los blancos de `a"`.
    ['say "hi" now', 'fhd2i"', 'say  now', [0, 4]],
    ['say "hi" now', 'fhd3i"', 'say  now', [0, 4]],
    ['say "hi" now', 'fhd2a"', 'say now', [0, 4]],
    // Párrafos: con `ip`, párrafos y tramos en blanco cuentan por uno; con `ap`, cada párrafo con su blanco.
    ['a\n\nb\n\nc', 'd2ap', 'c', [0, 0]],
    ['a\n\nb\n\nc', 'd3ap', '', [0, 0]],
    ['a\n\nb\n\nc', 'd3ip', '\nc', [0, 0]],
    ['a\nb\n\nc', 'd2ap', '', [0, 0]],
    ['a\n\nb', 'jd2ip', 'a', [0, 0]],
    ['a\n\nb', 'jd2ap', 'a\n\nb', [1, 0]],
    ['a\n\nb\n\nc\n\nd', 'y2ipP', 'a\n\na\n\nb\n\nc\n\nd', [0, 0]],
    // `.` repite con la misma cuenta, y una cuenta nueva la reemplaza entera (`d2w` se guarda como `2dw`).
    ['uno dos tres cuatro cinco', 'd2aw.', 'cinco', [0, 0]],
    ['uno dos tres cuatro cinco', 'd2aw3.', '', [0, 0]],
    ['uno dos tres cuatro cinco seis', 'd2w2.', 'cinco seis', [0, 0]],
    ['f(a(b)c)', 'fbd2i(.', 'f()', [0, 2]],
  ];
  it('abarcan lo mismo que en Vim', () => {
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it('en el modo visual, la cuenta agranda la selección (y la deja por caracteres)', () => {
    expect(run('uno dos tres cuatro', 'v2awd').text).toBe('tres cuatro');
    expect(run('uno dos tres cuatro', 'wv2iwd').text).toBe('uno tres cuatro');
    expect(run('f(a(b)c)', 'fbv2i(d').text).toBe('f()');
    // Fuera de todo paréntesis, `vi(` selecciona el de más adelante, como en Vim.
    expect(run('f(a) x', 'vi(d').text).toBe('f() x');
    expect(run('ab (cd)', 'vlli(d').text).toBe('ab ()');
    // Sobre un par vacío, `vi(` falla y la selección queda como estaba.
    expect(run('foo() x', 'vi(d').text).toBe('oo() x');
    expect(run('foo() x', 'f(vi(d').text).toBe('foo) x');
    expect(run('say "hi" now', 'fhv2i"d').text).toBe('say  now');
    expect(run('uno dos tres cuatro', 'V2awd').text).toBe('tres cuatro');
  });
});

describe('modo insertar', () => {
  it('i, a, I, A, o y O', () => {
    expect(run('ola', 'ih<Esc>').text).toBe('hola');
    expect(run('hol', '$aa<Esc>').text).toBe('hola');
    expect(run('  b', 'Ia<Esc>').text).toBe('  ab');
    expect(run('a', 'A;<Esc>').text).toBe('a;');
    expect(run('    a\nc', 'ob<Esc>').text).toBe('    a\n    b\nc');
    expect(run('b', 'Oa<Esc>').text).toBe('a\nb');
  });

  it('Esc vuelve un lugar a la izquierda', () => {
    const v = run('', 'ihola<Esc>');
    expect(v.cursor).toEqual([0, 3]);
    expect(v.mode).toBe('normal');
  });

  it('Enter conserva la sangría y Backspace une líneas', () => {
    expect(run('    a', 'A<CR>b<Esc>').text).toBe('    a\n    b');
    expect(run('ab', 'a<CR><Esc>').text).toBe('a\nb');
    expect(run('a\nb', 'ji<BS><Esc>').text).toBe('ab');
    expect(run('uno dos', 'A<C-w>tres<Esc>').text).toBe('uno tres');
  });

  it('la sangría automática se borra si no se escribió nada en la línea (como Vim, :h autoindent)', () => {
    // Comparado con Vim 9.1 (`ai sw=4 sts=4 et`): una línea en blanco dentro de código sangrado queda vacía, no con
    // cuatro espacios, y el cursor en la columna 0.
    for (const keys of ['o<Esc>', 'A<CR><Esc>', 'o<BS><Esc>']) {
      const v = run('    foo', keys);
      expect(v.text, keys).toBe('    foo\n');
      expect(v.cursor, keys).toEqual([1, 0]);
    }
    for (const keys of ['O<Esc>', 'cc<Esc>', 'S<Esc>']) {
      const v = run('    foo', keys);
      expect(v.text, keys).toBe(keys === 'O<Esc>' ? '\n    foo' : '');
      expect(v.cursor, keys).toEqual([0, 0]);
    }
    expect(run('    foo', '2o<Esc>').text).toBe('    foo\n\n');
    expect(run('    foo', 'o<Esc>.').text).toBe('    foo\n\n');
    // Enter en una línea sin nada escrito la deja vacía, y la siguiente sigue sangrada.
    const enter = run('    foo', 'o<CR>x<Esc>');
    expect(enter.text).toBe('    foo\n\n    x');
    expect(enter.cursor).toEqual([2, 4]);
    // Irse a otra línea también la borra.
    const up = run('    foo\n    bar', 'o<Up><Esc>');
    expect(up.text).toBe('    foo\n\n    bar');
    expect(up.cursor).toEqual([0, 3]);
  });

  it('la sangría automática se queda si se escribió algo, aunque después se borre', () => {
    expect(run('    foo', 'o <Esc>').text).toBe('    foo\n     ');
    expect(run('    foo', 'ox<BS><Esc>').text).toBe('    foo\n    ');
    expect(run('    foo', 'o<Tab><Esc>').text).toBe('    foo\n        ');
    expect(run('    foo', 'A<CR>bar<Esc>').text).toBe('    foo\n    bar');
  });

  it('un conteo repite lo escrito con su sangría, aunque la copia anterior termine en una línea en blanco', () => {
    expect(run('    foo', '2ofoo<CR><Esc>').text).toBe('    foo\n    foo\n\n    foo\n');
    expect(run('    foo', '2Ox<CR><Esc>').text).toBe('    x\n\n    x\n\n    foo');
  });

  it('mover el cursor en la línea, Supr o un Backspace que une líneas terminan la sangría automática: se queda', () => {
    // Comparado con Vim 9.1: <Left> y <Right> cuentan solo si mueven el cursor; <Del> cuenta aunque no borre nada.
    const cases: [string, string, string, [number, number]][] = [
      ['    foo\n    bar', 'o<Left><Esc>', '    foo\n    \n    bar', [1, 2]],
      ['    foo', 'cc<Left><Esc>', '    ', [0, 2]],
      ['    foo', 'o<Left><Right><Esc>', '    foo\n    ', [1, 3]],
      ['    foo\n\nbar', 'o<Del><Esc>', '    foo\n    \nbar', [1, 3]],
      ['    foo', 'o<Del><Esc>', '    foo\n    ', [1, 3]],
      [' \nx', 'o<BS><BS><Esc>', ' \nx', [0, 0]],
      // <Right> al final de la línea no mueve nada: la sangría se sigue borrando.
      ['    foo', 'o<Right><Esc>', '    foo\n', [1, 0]],
      ['    foo', 'o<Left><CR><Esc>', '    foo\n   \n', [2, 0]],
      ['    foo\n    bar', 'o<Up><Down><Esc>', '    foo\n\n    bar', [1, 0]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it('un conteo repite lo insertado', () => {
    expect(run('', '3iab<Esc>').text).toBe('ababab');
    expect(run('x', '2ox<Esc>').text).toBe('x\nx\nx');
  });

  it('<C-r>{registro} escribe lo que tiene el registro, como si se tipeara', () => {
    // Comparado con Vim 9.1 (`ai sw=4 sts=4 et`).
    const cases: [string, string, string, Pos][] = [
      ['hola mundo', 'yiwA <C-r>"<Esc>', 'hola mundo hola', [0, 14]],
      ['hola mundo', '"ayiwo<C-r>a!<Esc>', 'hola mundo\nhola!', [1, 4]],
      // Una mayúscula lee la minúscula, `0` es lo último copiado y `/`, la última búsqueda.
      ['uno dos', '"ayiwwi<C-r>A<Esc>', 'uno unodos', [0, 6]],
      ['a b', 'ywA <C-r>0<Esc>', 'a b a ', [0, 5]],
      ['ab', '/b<CR>A <C-r>/<Esc>', 'ab b', [0, 3]],
      // Un registro de líneas termina en un salto de línea, y cada salto trae la sangría automática.
      ['uno\ndos', 'yyjA <C-r>"<Esc>', 'uno\ndos uno\n', [2, 0]],
      ['    a', 'yyo<C-r>"<Esc>', '    a\n        a\n', [2, 0]],
      ['uno\ndos', 'ddi<C-r>"<Esc>', 'uno\ndos', [1, 0]],
      // Uno vacío o desconocido no escribe nada, y la tecla que lo nombra se consume, aunque sea Esc.
      ['hola mundo', 'Ahey <C-r>"<Esc>', 'hola mundohey ', [0, 13]],
      ['ab', 'A<C-r>z<Esc>', 'ab', [0, 1]],
      ['ab', 'A<C-r><Esc>x<Esc>', 'abx', [0, 2]],
      // `<C-r><C-r>` también espera el registro; un tercer `<C-r>` ya es el nombre (no es un registro).
      ['uno dos', 'yiwA <C-r><C-r>"<Esc>', 'uno dos uno', [0, 10]],
      ['uno\ndos', 'yyjA <C-r><C-r>"<Esc>', 'uno\ndos uno\n', [2, 0]],
      ['uno dos', 'yiwA <C-r><C-r><C-r>"<Esc>', 'uno dos "', [0, 8]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
      expect(v.mode, keys).toBe('normal');
    }
  });

  it('. y la cuenta repiten el texto que entró con <C-r>, no lo que tiene el registro ahora', () => {
    expect(run('ab\ncd', '"ayiwA-<C-r>a<Esc>j"ayiw.').text).toBe('ab-ab\ncd-ab');
    expect(run('ab', '"ayiw3A-<C-r>a<Esc>').text).toBe('ab-ab-ab-ab');
  });

  it('<C-u> y <C-w> se detienen donde empezó lo escrito, y otro toque sigue con lo de antes', () => {
    // Comparado con Vim 9.1 (`Insstart_orig` en `ins_bs`, con `backspace=indent,eol,start`).
    const cases: [string, string, string, Pos][] = [
      ['uno dos', 'A tres<C-u><Esc>', 'uno dos', [0, 6]],
      ['uno dos', 'A tres<C-u><C-u><Esc>', '', [0, 0]],
      ['uno dos', 'A tres<C-w><C-w><Esc>', 'uno dos', [0, 6]],
      ['uno dos', 'A tres<C-w><C-w><C-w><Esc>', 'uno ', [0, 3]],
      ['foo bar', 'A baz qux<C-w><C-w><C-w><Esc>', 'foo bar', [0, 6]],
      ['uno dos', '0wi<C-w><Esc>', 'dos', [0, 0]],
      // `<C-u>` también se detiene en la sangría.
      ['    foo', 'A bar<C-u><C-u><Esc>', '    ', [0, 3]],
      ['    foo', 'obar<C-u><Esc>', '    foo\n    ', [1, 3]],
      ['    foo', 'obar<C-u><C-u><Esc>', '    foo\n', [1, 0]],
      // Al principio de la línea une con la de arriba, como Backspace; si ahí empezaba lo escrito, ahora empieza donde
      // se unieron.
      ['uno dos', 'A tres<CR>cuatro<C-u><C-u><Esc>', 'uno dos tres', [0, 11]],
      ['uno\ndos', 'jI<BS>ab<C-u><Esc>', 'unodos', [0, 2]],
      // Borrar más atrás no mueve el comienzo: lo que se escriba después se borra solo hasta ahí.
      ['uno dos', 'A tres<C-u><C-u>abcdefghij<C-u><Esc>', 'abcdefg', [0, 6]],
      // Con flechas: si el cursor quedó a la derecha del comienzo, el tope sigue ahí; si no, pasa al cursor.
      ['uno dos', 'A tres<Left><Left><C-u><Esc>', 'uno doses', [0, 6]],
      ['uno dos', 'A tres<Left><Left><Right><Right>X<C-u><Esc>', 'uno dos', [0, 6]],
      ['uno dos', 'A<Left><Left>xy<C-u><Esc>', 'uno dos', [0, 4]],
      ['uno\ndos', 'jA tres<Up>X<C-u><Esc>', 'uno\ndos tres', [0, 2]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it('Backspace, <C-w> y <C-u> al principio del texto no se anotan: la cuenta y `.` no los repiten, como Vim', () => {
    // Lo esperado sale de `loop.py vim --set ai --set backspace=indent,eol,start`: Vim pita y no los guarda en el redo.
    const cases: [string, string, string, Pos][] = [
      ['xy', '3i<BS>a<Esc>', 'aaaxy', [0, 2]],
      ['xy', '3i<C-u>a<Esc>', 'aaaxy', [0, 2]],
      ['xy', 'i<C-w>a<Esc>l.', 'aaxy', [0, 1]],
      ['xy\nzw', 'i<BS>a<Esc>j0.', 'axy\nazw', [1, 0]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect([v.text, v.cursor], keys).toEqual([expected, cursor]);
    }
  });

  it('. repite <C-u> y <C-w> desde donde empieza la inserción nueva', () => {
    expect(run('uno dos\nseis', 'A tres<CR><C-w>x<Esc>j.').text).toBe('uno dos tresx\nseis tresx');
    expect(run('uno dos\nseis', 'A tres<CR><C-u>x<Esc>j.').text).toBe('uno dos tresx\nseis tresx');
  });

  it('deshacer una inserción deja el cursor donde se cambió el texto por primera vez', () => {
    // Comparado con Vim 9.1: si el comando ya cambió algo antes de escribir (`cw`, `o`), manda eso.
    const cases: [string, string, Pos][] = [
      ['uno dos', 'Ax<Esc>u', [0, 6]],
      ['uno dos', 'wax<Esc>u', [0, 5]],
      ['uno dos', 'wIx<Esc>u', [0, 0]],
      ['uno dos', '3Ax<Esc>u', [0, 6]],
      ['uno dos', 'A<Left><Left>x<Esc>u', [0, 5]],
      ['uno dos', 'A<BS><BS>x<Esc>u', [0, 6]],
      ['uno dos\nseis', 'jAx<Esc>ku', [1, 3]],
      ['uno dos', 'wcwx<Esc>u', [0, 4]],
      ['uno\ndos', 'ox<Esc>u', [0, 0]],
    ];
    for (const [text, keys, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(text);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });
});

describe('un comando de normal desde insertar (<C-o>, #199)', () => {
  it('corre un comando y vuelve a escribir donde quedó el cursor, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`); los de Backspace, con `--set bs=indent,eol,start`,
    // como el motor. [texto, teclas, texto, cursor, modo].
    const cases: [string, string, string, Pos, string][] = [
      ['uno\ndos\ntres\ncuatro\ncinco', 'Gi<C-o>2ddX<Esc>', 'uno\ndos\ntres\ncuatro\nXcinco', [4, 0], 'normal'],
      ['abc def', 'ifoo<C-o>xbar<Esc>', 'foobarbc def', [0, 5], 'normal'],
      ['abc def', 'i<C-o>wX<Esc>', 'abc Xdef', [0, 4], 'normal'],
      ['abc def', 'i<C-o>dw', 'def', [0, 0], 'insert'],
      ['abc def', 'i<C-o>:s/a/z/<CR>', 'zbc def', [0, 0], 'insert'],
      ['abc def', 'ifoo<C-o>/d<CR>X<Esc>', 'fooabc Xdef', [0, 7], 'normal'],
      // Un `<Esc>` (también tras una cuenta) cancela el comando y se sigue escribiendo; la cuenta de `3i` se pierde.
      ['abc def', 'ix<C-o><Esc>', 'xabc def', [0, 1], 'insert'],
      ['abc def', 'ifoo<C-o>2<Esc>bar<Esc>', 'foobarabc def', [0, 5], 'normal'],
      ['abc def', '3ix<C-o>ly<Esc>', 'xaybc def', [0, 2], 'normal'],
      // Desde el final de la línea: el cursor vuelve uno para el comando, y después del final si no salió de ahí.
      ['abc def', 'A<C-o>x<Esc>', 'abc de', [0, 5], 'normal'],
      ['abc def', 'A<C-o>h<Esc>', 'abc def', [0, 4], 'normal'],
      ['abc def', 'A<C-o>hX<Esc>', 'abc dXef', [0, 5], 'normal'],
      ['abc def', 'A<C-o>0X<Esc>', 'Xabc def', [0, 0], 'normal'],
      ['abc\ndef', 'A<C-o>jZ<Esc>', 'abc\ndefZ', [1, 3], 'normal'],
      ['abc\ndef', 'Ofoo<C-o>jbar<Esc>', 'foo\nabcbar\ndef', [1, 5], 'normal'],
      ['abc def', 'ifoo<C-o>$bar<Esc>', 'fooabc defbar', [0, 12], 'normal'],
      ['a😀', 'A<C-o>lZ<Esc>', 'a😀Z', [0, 3], 'normal'],
      ['a😀', 'A<C-o>hZ<Esc>', 'Za😀', [0, 0], 'normal'],
      // En una línea de un carácter, `0` y `^` olvidan que estaba al final (`nv_beginline`); `h` que falla, no.
      ['x', 'A<C-o>0Z<Esc>', 'Zx', [0, 0], 'normal'],
      ['x', 'A<C-o>^Z<Esc>', 'Zx', [0, 0], 'normal'],
      ['x', 'A<C-o>hlZ<Esc>', 'xlZ', [0, 2], 'normal'],
      ['x', 'A<C-o>1|Z<Esc>', 'xZ', [0, 1], 'normal'],
      // Pegar por caracteres deja el cursor después de lo pegado (`do_put` con `restart_edit`); por líneas, no.
      ['uno dos', 'yiwwiX<C-o>PY<Esc>', 'uno XunoYdos', [0, 8], 'normal'],
      ['uno dos', 'yiwwiX<C-o>pY<Esc>', 'uno XdunoYos', [0, 9], 'normal'],
      ['uno dos', 'yiwwiX<C-o>2pY<Esc>', 'uno XdunounoYos', [0, 12], 'normal'],
      ['uno dos', 'yiwA<C-o>PY<Esc>', 'uno dounosY', [0, 10], 'normal'],
      ['uno dos', 'yiwA<C-o>pY<Esc>', 'uno dosunoY', [0, 10], 'normal'],
      ['uno\ndos', 'yyiX<C-o>pY<Esc>', 'Xuno\nYuno\ndos', [1, 0], 'normal'],
      // Un `:normal` o un `:g` como comando de `<C-o>` no se llevan la vuelta a escribir.
      ['uno dos', 'iX<C-o>:normal x<CR>Y<Esc>', 'XYno dos', [0, 1], 'normal'],
      ['uno dos', 'iX<C-o>:g/o/normal x<CR>Y<Esc>', 'Yuno dos', [0, 0], 'normal'],
      // Un comando que entra él mismo a insertar ya no vuelve; una selección vuelve al cerrarse.
      ['abc def', 'ix<C-o>ay<Esc>', 'xaybc def', [0, 2], 'normal'],
      ['abc def', 'ifoo<C-o>vl<Esc>bar<Esc>', 'fooabarbc def', [0, 6], 'normal'],
      ['abc def', 'ifoo<C-o>vlybar<Esc>', 'foobarabc def', [0, 5], 'normal'],
      ['abc def', 'Rxy<C-o>lz<Esc>', 'xyczdef', [0, 3], 'normal'],
      ['abc def', 'ixy<C-o>hz<BS><BS><Esc>', 'yabc def', [0, 0], 'normal'],
    ];
    for (const [text, keys, out, cursor, mode] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, out, cursor, mode]);
    }
  });

  it('lo de antes, el comando y lo de después son tres pasos de deshacer, y . repite lo último escrito', () => {
    const cases: [string, string, string, Pos, string][] = [
      ['abc def', 'ifoo<C-o>xbar<Esc>u', 'foobc def', [0, 3], 'normal'],
      ['abc def', 'ifoo<C-o>xbar<Esc>uu', 'fooabc def', [0, 3], 'normal'],
      ['abc def', 'ifoo<C-o>dwbar<Esc>u', 'foodef', [0, 3], 'normal'],
      ['abc def', 'Rxy<C-o>lz<Esc>u', 'xyc def', [0, 3], 'normal'],
      ['abc def', 'ifoo<C-o>u', 'abc def', [0, 0], 'insert'],
      ['abc def', 'ifoo<C-o>ux<Esc>', 'xabc def', [0, 0], 'normal'],
      ['abc def', 'ifoo<C-o>xbar<Esc>.', 'foobabarrbc def', [0, 7], 'normal'],
      // Sin escribir nada después, `.` repite el comando; durante el comando, lo de antes de la inserción.
      ['abc def', 'ifoo<C-o>x<Esc>.', 'fobc def', [0, 2], 'normal'],
      ['abc def', 'x$ifoo<C-o>.<Esc>', 'bc defoo', [0, 7], 'normal'],
      ['abc def', 'x$ifoo<C-o>.bar<Esc>.', 'bc defoobabarr', [0, 12], 'normal'],
      ['abc def', 'qaifoo<C-o>xbar<Esc>q0@a', 'foobaroobarbc def', [0, 5], 'normal'],
      // `.` de un cambio que escribe: si entra por un operador (`cw`), termina en normal y la `Y` copia la línea; si
      // entra por `i`, `a`, `A` u `o`, vuelve a escribir después.
      ['uno dos cuatro', 'wcwZ<Esc>wiX<C-o>.Y<Esc>', 'uno Z XZ', [0, 7], 'normal'],
      ['uno dos cuatro', 'wcwZ<Esc>wiX<C-o>.Y<Esc>w.', 'uno Z XZ', [0, 7], 'normal'],
      ['uno dos cuatro', 'sZ<Esc>wiX<C-o>.Y<Esc>', 'Zno XZos cuatro', [0, 5], 'normal'],
      ['uno dos cuatro', 'aZ<Esc>wiX<C-o>.Y<Esc>', 'uZno XdYZos cuatro', [0, 7], 'normal'],
      ['uno dos cuatro', 'AZ<Esc>0wiX<C-o>.Y<Esc>', 'uno Xdos cuatroZYZ', [0, 16], 'normal'],
    ];
    for (const [text, keys, out, cursor, mode] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, out, cursor, mode]);
    }
  });
});

describe('modo reemplazar (R)', () => {
  it('cada tecla pisa un carácter, Backspace lo devuelve y Esc vuelve a normal, como Vim', () => {
    // Lo esperado sale de `loop.py vim --set ai --set backspace=indent,eol,start` (vim 9.1, `feedkeys`):
    // [texto, teclas, cursor de partida, texto, cursor, modo].
    const cases: [string, string, Pos, string, Pos, string][] = [
      ['hola mundo', 'Rxy', [0, 0], 'xyla mundo', [0, 2], 'replace'],
      ['hola mundo', 'Rxy<Esc>', [0, 0], 'xyla mundo', [0, 1], 'normal'],
      ['hola mundo', 'Rab<C-c>', [0, 0], 'abla mundo', [0, 1], 'normal'],
      ['hola mundo', '"aRab<Esc>', [0, 0], 'abla mundo', [0, 1], 'normal'],
      ['hola mundo', 'R<Esc>', [0, 0], 'hola mundo', [0, 0], 'normal'],
      ['hola mundo', 'lR<Esc>', [0, 0], 'hola mundo', [0, 0], 'normal'],
      // Pasado el final de la línea, agrega.
      ['hola', 'lRxyzw<Esc>', [0, 0], 'hxyzw', [0, 4], 'normal'],
      ['hola', '$Rab<Esc>', [0, 0], 'holab', [0, 4], 'normal'],
      ['', 'Rab<Esc>', [0, 0], 'ab', [0, 1], 'normal'],
      // Backspace devuelve lo que se pisó y borra lo agregado; antes de donde empezó, solo mueve el cursor.
      ['hola', 'lRxyzw<BS><BS><BS><Esc>', [0, 0], 'hxla', [0, 1], 'normal'],
      ['hola', 'lRxyzw<BS><BS><BS><BS><BS><BS><Esc>', [0, 0], 'hola', [0, 0], 'normal'],
      ['hola mundo', 'wR<BS>x<Esc>', [0, 0], 'holaxmundo', [0, 4], 'normal'],
      ['hola mundo', 'wR<BS><BS>xy<BS><BS><BS><Esc>', [0, 0], 'hola mundo', [0, 1], 'normal'],
      ['hola\nmundo', 'jR<BS>x<Esc>', [0, 0], 'holax\nmundo', [0, 4], 'normal'],
      ['hola\nmundo', 'jR<BS><BS>x<Esc>', [0, 0], 'holx\nmundo', [0, 3], 'normal'],
      // `<C-w>` y `<C-u>` devuelven de una vez una palabra o todo lo escrito.
      ['hola mundo', 'Rab cd<C-w><Esc>', [0, 0], 'ab a mundo', [0, 2], 'normal'],
      ['hola mundo', 'Rab<C-w><Esc>', [0, 0], 'hola mundo', [0, 0], 'normal'],
      ['hola mundo', 'Rabc<C-u><Esc>', [0, 0], 'hola mundo', [0, 0], 'normal'],
      // Supr borra el de debajo; Backspace sigue devolviendo lo de antes.
      ['hola mundo', 'Rab<Del><Esc>', [0, 0], 'aba mundo', [0, 1], 'normal'],
      ['hola mundo', 'Rab<Del><BS><BS><Esc>', [0, 0], 'hoa mundo', [0, 0], 'normal'],
      // Enter parte la línea sin pisar nada; Backspace la vuelve a unir, también con la sangría automática.
      ['hola mundo', 'Rab<CR>cd<Esc>', [0, 0], 'ab\ncd mundo', [1, 1], 'normal'],
      ['hola mundo', 'Rab<CR><Esc>', [0, 0], 'ab\nla mundo', [1, 0], 'normal'],
      ['hola mundo', 'Rab<CR>cd<BS><BS><BS><BS><Esc>', [0, 0], 'aola mundo', [0, 0], 'normal'],
      ['    hola mundo', 'wRab<CR>c<Esc>', [0, 0], '    ab\n    ca mundo', [1, 4], 'normal'],
      ['    hola mundo', 'wRab<CR><BS><BS>x<Esc>', [0, 0], '    ab\n  xa mundo', [1, 2], 'normal'],
      // Las flechas se mueven sin cambiar de modo; lo de antes de la flecha ya no se devuelve.
      ['hola mundo', 'wRab<Left>c<Esc>', [0, 0], 'hola acndo', [0, 6], 'normal'],
      ['hola mundo', 'wRab<Left><BS><Esc>', [0, 0], 'hola abndo', [0, 4], 'normal'],
      ['hola mundo', 'Rabc<Left><BS><Esc>', [0, 0], 'abca mundo', [0, 0], 'normal'],
      ['hola mundo', 'Rabc<Left><Right><BS><Esc>', [0, 0], 'abca mundo', [0, 1], 'normal'],
      ['hola mundo', 'Rab<Left>x<Right>y<BS><BS><BS><Esc>', [0, 0], 'axla mundo', [0, 0], 'normal'],
      ['hola mundo', 'Rab<Right><Right>c<Esc>', [0, 0], 'ablacmundo', [0, 4], 'normal'],
      ['hola\nmundo', 'Rab<Down>c<Esc>', [0, 0], 'abla\nmucdo', [1, 2], 'normal'],
      // Tab pisa un solo carácter con la sangría (como Vim con `expandtab`, `ts=4`, `sts=4`), y Backspace lo devuelve.
      ['hola', 'R<Tab>x<Esc>', [0, 0], '    xla', [0, 4], 'normal'],
      ['hola', 'R<Tab><BS>x<Esc>', [0, 0], 'xola', [0, 0], 'normal'],
      ['', 'R<Tab>a<Esc>', [0, 0], '    a', [0, 4], 'normal'],
      // `<C-r>` escribe el registro como tecleado: también pisa.
      ['ab\nhola', 'yiwjR<C-r>0x<Esc>', [0, 0], 'ab\nabxa', [1, 2], 'normal'],
      // Un carácter fuera del plano básico pisa uno, y Backspace lo devuelve entero (columnas en UTF-16).
      ['h😀la mundo', 'Rab<BS><BS><Esc>', [0, 0], 'h😀la mundo', [0, 0], 'normal'],
      ['hola mundo', 'R😀b<Esc>', [0, 0], '😀bla mundo', [0, 2], 'normal'],
      ['hola mundo', 'R😀b<BS><BS><Esc>', [0, 0], 'hola mundo', [0, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('salir de insertar o reemplazar, Backspace y las flechas no parten un carácter fuera del plano básico (#193)', () => {
    // Lo esperado sale de `loop.py vim --set ai --set backspace=indent,eol,start` (vim 9.1, `feedkeys`). Las columnas
    // van en UTF-16: un emoji ocupa dos, y el cursor nunca queda entre sus dos mitades.
    const cases: [string, string, string, Pos][] = [
      ['ab', 'R😀<Esc>', '😀b', [0, 0]],
      ['ab', 'R😀<Esc>.', '😀b', [0, 0]],
      ['abcd', 'R😀😀<Esc>', '😀😀cd', [0, 2]],
      ['ab', 'i😀<Esc>.', '😀😀ab', [0, 0]],
      ['ab', 'A😀<Esc>', 'ab😀', [0, 2]],
      ['ab', 'A😀<Esc>.', 'ab😀😀', [0, 4]],
      // `a` sobre un emoji escribe después de sus dos mitades.
      ['ab', 'a😀<Esc>.', 'a😀😀b', [0, 3]],
      ['😀b', 'ax<Esc>', '😀xb', [0, 2]],
      ['ab', '3A😀<Esc>', 'ab😀😀😀', [0, 6]],
      ['ab', 'o😀<Esc>', 'ab\n😀', [1, 0]],
      ['ab', 'a😀x<BS><Esc>', 'a😀b', [0, 1]],
      // Backspace borra el emoji entero, también el que ya estaba antes de entrar.
      ['ab', 'a😀<BS><Esc>', 'ab', [0, 0]],
      ['😀😀', 'A<BS><Esc>', '😀', [0, 0]],
      ['ab😀', 'A<BS><Esc>', 'ab', [0, 1]],
      // Las flechas cruzan el emoji de una vez.
      ['ab', 'A😀<Left><Esc>', 'ab😀', [0, 1]],
      ['ab', 'A😀<Left>x<Esc>', 'abx😀', [0, 2]],
      ['a😀', '0a<Right>x<Esc>', 'a😀x', [0, 3]],
      ['a😀b', '0a<Right><Esc>', 'a😀b', [0, 1]],
      // Supr también borra el emoji entero.
      ['a😀b', '0a<Del><Esc>', 'ab', [0, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, 'normal']);
    }
  });

  it('en normal, los movimientos y cambios de un carácter no parten un emoji (#207)', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`). Las columnas van en UTF-16: un emoji ocupa dos, `h` y `l`
    // lo cruzan de un paso, y `x`, `X`, `s`, `cl`, `yl`, `~`, `r` y sus cuentas lo toman entero.
    const cases: [string, string, string, Pos][] = [
      ['😀b', 'x', 'b', [0, 0]],
      ['😀', 'x', '', [0, 0]],
      ['a😀b', 'lx', 'ab', [0, 1]],
      ['😀😀', 'lx', '😀', [0, 0]],
      ['😀😀b', '2x', 'b', [0, 0]],
      ['a😀b', '3x', '', [0, 0]],
      ['a😀b', 'lx.', 'a', [0, 0]],
      ['ab😀', '$X', 'a😀', [0, 1]],
      ['😀😀b', '$3X', 'b', [0, 0]],
      ['😀b', 'clx<Esc>', 'xb', [0, 0]],
      ['😀b', 'sZ<Esc>', 'Zb', [0, 0]],
      ['😀😀b', '2sZ<Esc>', 'Zb', [0, 0]],
      ['😀b', 'ylp', '😀😀b', [0, 2]],
      ['😀b', 'ylP', '😀😀b', [0, 0]],
      ['😀😀b', '2yl$p', '😀😀b😀😀', [0, 7]],
      ['a😀b', 'ld2l', 'a', [0, 0]],
      ['a😀b', 'ldh', '😀b', [0, 0]],
      ['😀b', '~', '😀b', [0, 2]],
      ['a😀b', '~~~', 'A😀B', [0, 3]],
      ['😀b', '3~', '😀B', [0, 2]],
      ['😀b', 'rZ', 'Zb', [0, 0]],
      ['😀😀b', '2rZ', 'ZZb', [0, 1]],
      ['😀b', '3rZ', '😀b', [0, 0]],
      ['ab', '2r😀', '😀😀', [0, 2]],
      // `l`, `h`, `$`, las flechas y el espacio llegan al principio del emoji, nunca a su segunda mitad.
      ['a😀b', 'll', 'a😀b', [0, 3]],
      ['a😀b', '$h', 'a😀b', [0, 1]],
      ['a😀b', '$2h', 'a😀b', [0, 0]],
      ['😀😀', 'll', '😀😀', [0, 2]],
      ['a😀', '$x', 'a', [0, 0]],
      ['😀😀😀', '$x', '😀😀', [0, 2]],
      ['a😀b', 'l<Space>x', 'a😀', [0, 1]],
      ['a😀b', '$<BS>x', 'ab', [0, 1]],
      ['a😀b', '$<Left>x', 'ab', [0, 1]],
      ['a😀b', 'g_x', 'a😀', [0, 1]],
      ['ab😀', 'd$', '', [0, 0]],
      ['a 😀', 'wde', 'a ', [0, 1]],
      // `j`, `k` y ↑/↓ en insertar tampoco caen en la segunda mitad.
      ['abc\n😀b', 'ljx', 'abc\nb', [1, 0]],
      ['abcd\n😀😀', 'llljx', 'abcd\n😀', [1, 0]],
      ['xyz\na😀b', 'jlvkd', 'xb', [0, 1]],
      ['a😀b\nxyz', 'jlli<Up>Z<Esc>', 'aZ😀b\nxyz', [0, 1]],
      ['xyz\n😀b', 'li<Down>Z<Esc>', 'xyz\nZ😀b', [1, 0]],
      // `f`, `t`, `F`, `T`, `;` y `,` buscan un emoji o saltan sobre él como sobre cualquier carácter.
      ['a😀b😀c', 'f😀;x', 'a😀bc', [0, 4]],
      ['a😀b😀c', '$F😀,x', 'a😀bc', [0, 4]],
      ['😀ab', 'tbx', '😀b', [0, 2]],
      ['a😀bc', '$T😀x', 'a😀c', [0, 3]],
      ['😀b😀b', 'tb;x', '😀bb', [0, 3]],
      ['b😀b😀x', '$Tb;x', 'bb😀x', [0, 1]],
      ['a😀b😀c', '$T😀;x', 'a😀😀c', [0, 3]],
      ['😀bc', '$T😀;x', '😀c', [0, 2]],
      ['a😀b', 'dt😀', '😀b', [0, 0]],
      ['a😀b', 'df😀', 'b', [0, 0]],
      // `r` en visual pone un carácter por carácter seleccionado.
      ['😀ab', 'vlr😀', '😀😀b', [0, 0]],
      ['a😀b', 'lvlrZ', 'aZZ', [0, 1]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, 'normal']);
    }
  });

  it('la cuenta, `.`, deshacer, las macros y :normal, como Vim', () => {
    // Lo esperado sale de `loop.py vim --set ai --set backspace=indent,eol,start` (vim 9.1, `feedkeys`).
    const cases: [string, string, Pos, string, Pos, string][] = [
      ['hola mundo', '3Rab<Esc>', [0, 0], 'abababundo', [0, 5], 'normal'],
      ['hola', '3Rab<Esc>', [0, 0], 'ababab', [0, 5], 'normal'],
      ['hola mundo', '2Rab<BS><Esc>', [0, 0], 'aala mundo', [0, 1], 'normal'],
      ['hola mundo', '2Rab<CR>c<Esc>', [0, 0], 'ab\ncab\ncundo', [2, 0], 'normal'],
      ['hola mundo y mas', 'Rab<Esc>w.', [0, 0], 'abla abndo y mas', [0, 6], 'normal'],
      ['hola mundo y mas', 'Rab<Esc>w3.', [0, 0], 'abla abababy mas', [0, 10], 'normal'],
      ['hola mundo', '3Rab<Esc>j.', [0, 0], 'ababaababab', [0, 10], 'normal'],
      ['hola\nmundo', 'Rab<Esc>j0.', [0, 0], 'abla\nabndo', [1, 1], 'normal'],
      // Tras una flecha, `.` repite como `1i` lo escrito después (`stop_arrow` de Vim).
      ['hola mundo', 'Ra<Left>b<Esc>.', [0, 3], 'holbb mundo', [0, 3], 'normal'],
      ['hola mundo', 'Rab<Esc>u', [0, 0], 'hola mundo', [0, 0], 'normal'],
      ['hola mundo', 'lRab<Esc>u', [0, 0], 'hola mundo', [0, 1], 'normal'],
      ['hola mundo', '2Rab<Esc>u', [0, 0], 'hola mundo', [0, 0], 'normal'],
      ['hola mundo y mas', 'Rab<Esc>w.u', [0, 0], 'abla mundo y mas', [0, 5], 'normal'],
      ['hola mundo', 'qaRxy<Esc>wq@a', [0, 0], 'xyla xyndo', [0, 9], 'normal'],
      ['hola mundo', ':normal Rxy<CR>', [0, 0], 'xyla mundo', [0, 1], 'normal'],
      // Pisar una letra con la misma, un Backspace que solo retrocede o un Supr sin nada que borrar dejan su paso de
      // deshacer (`u_save` en `stop_arrow`): `u` deshace el `.` y no lo de antes.
      ['hola mundo', 'Rz<Esc>0.u', [0, 0], 'zola mundo', [0, 0], 'normal'],
      ['  uno dos\n  tres', 'wR<BS><Esc>u', [0, 0], '  uno dos\n  tres', [0, 2], 'normal'],
      ['x', 'G$R<Del><BS><Esc>0.u', [0, 0], '', [0, 0], 'normal'],
      // Backspace al principio del texto no hace nada y no se anota: ni la cuenta ni `.` lo repiten.
      ['ab\ncd ef\nghi', 'R<BS>a<Esc>3.', [0, 0], 'aaa\ncd ef\nghi', [0, 2], 'normal'],
      ['hola mundo', '3R<BS><Left><Down>zz<Esc>', [0, 0], 'zzzzzzundo', [0, 5], 'normal'],
      // Enter le quita a la línea partida el espacio del principio, y Backspace se lo devuelve al unir.
      ['  uno dos\n  tres', '2R<CR><BS><Esc>', [0, 0], '  uno dos\n  tres', [0, 0], 'normal'],
      // Backspace sube a la línea de arriba sin unir, y lo escrito empieza ahí: `<C-u>` se detiene en ese punto.
      ['ab\ncd ef\nghi', 'jR<BS> <C-u><CR><C-w><Esc>', [0, 0], 'ab\ncd ef\nghi', [0, 1], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });
});

describe('movimientos por palabras con emojis (#207)', () => {
  it('los movimientos por palabras toman un emoji entero, como una clase aparte (#207)', () => {
    // Lo esperado sale de `loop.py vim --set backspace=indent,eol,start` (vim 9.1, `feedkeys`). En Vim un emoji es una
    // clase propia (`utf_class` da 3): `😀b` son dos palabras, `😀😀` una y `😀,` dos. Antes, cada mitad contaba como
    // puntuación y `de`, `dge` o `ciw` dejaban una mitad suelta.
    const cases: [string, string, string, Pos][] = [
      ['😀b c😀 d', 'e', '😀b c😀 d', [0, 2]],
      ['😀b c😀 d', 'de', ' c😀 d', [0, 0]],
      ['😀b c😀 d', 'ceZ<Esc>', 'Z c😀 d', [0, 0]],
      ['😀b c😀 d', 'dw', 'b c😀 d', [0, 0]],
      ['😀b c😀 d', '3e', '😀b c😀 d', [0, 5]],
      ['😀,b', 'w', '😀,b', [0, 2]],
      ['😀,b', 'diw', ',b', [0, 0]],
      ['😀,b', '$b', '😀,b', [0, 2]],
      ['😀😀 ab', 'daw', 'ab', [0, 0]],
      ['😀😀 ab', 'e', '😀😀 ab', [0, 2]],
      ['a😀😀b', '$b', 'a😀😀b', [0, 1]],
      ['a😀😀b', 'lciwZ<Esc>', 'aZb', [0, 1]],
      ['😀b', '$dge', '', [0, 0]],
      ['a😀b', '$ge', 'a😀b', [0, 1]],
      ['a 😀b c', 'wved', 'a  c', [0, 2]],
      ['😀\nab', 'e', '😀\nab', [1, 1]],
      ['😀 😀 😀', '2daw', '😀', [0, 0]],
      ['😀 😀 😀', 'wv2iwd', '😀 😀', [0, 3]],
      // Un tono de piel (👍🏽), una bandera (🇨🇱) y las marcas que se pegan (el U+FE0F de ❤️, el U+20E3 de 1️⃣, un acento
      // combinado) van con el carácter de antes: `dw` no deja nada suelto.
      ['👍🏽 x', 'dw', 'x', [0, 0]],
      ['👍🏽 x', 'w', '👍🏽 x', [0, 5]],
      ['👍🏽x y', 'e', '👍🏽x y', [0, 2]],
      ['😀🇨🇱 x', 'dw', 'x', [0, 0]],
      ['a🇨🇱 x', 'lb', 'a🇨🇱 x', [0, 0]],
      ['🇨🇱b', 'diw', 'b', [0, 0]],
      ['❤️ x', 'dw', 'x', [0, 0]],
      ['❤️x y', 'cwZ<Esc>', 'Zx y', [0, 0]],
      ['❤️❤️ x', 'w', '❤️❤️ x', [0, 5]],
      ['1️⃣ x', 'dw', 'x', [0, 0]],
      ['a 1️⃣b', 'wdiw', 'a ', [0, 1]],
      ['e\u0301x y', 'dw', 'y', [0, 0]],
      // `W` y `E` siguen juntando todo lo que no es blanco.
      ['a😀😀b, 😀;x', 'dE', ' 😀;x', [0, 0]],
      ['a😀😀b, 😀;x', 'WdW', 'a😀😀b, ', [0, 7]],
      // `<C-w>` en insertar borra el emoji entero y lo toma como una palabra aparte.
      ['ab😀', 'A<C-w><Esc>', 'ab', [0, 1]],
      ['x 😀😀', 'A<C-w><Esc>', 'x ', [0, 1]],
      ['😀.😀 😀', 'A<C-w><C-w><Esc>', '😀.', [0, 2]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, 'normal']);
    }
  });

  it('`*` y `#` buscan un emoji, y fuera de una palabra toman la siguiente o la puntuación, como Vim (#207)', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`); el tercer valor es el cursor de partida. Vim busca
    // lo que da `find_ident_at_pos`: la palabra bajo el cursor o la siguiente de la línea (un emoji es palabra), y si no
    // queda ninguna, la puntuación, sin `\<` ni `\>`. Antes, el motor fallaba en todo lo que no era una letra.
    const cases: [string, string, Pos, Pos][] = [
      ['😀 a 😀😀 😀', '*', [0, 0], [0, 10]],
      ['😀 a 😀😀 😀', '#', [0, 0], [0, 10]],
      ['a😀 b😀', '*', [0, 1], [0, 5]],
      ['❤️ x ❤️', '*', [0, 0], [0, 5]],
      ['❤️❤️ ❤️', '*', [0, 0], [0, 0]],
      ['+🇨🇱+ 🇨🇱', '*', [0, 0], [0, 7]],
      ['e\u0301x ex e\u0301x', '*', [0, 0], [0, 7]],
      // Sobre un blanco o una puntuación, la palabra que sigue en la línea.
      [' ab x ab', '*', [0, 0], [0, 6]],
      ['(foo) foo', '*', [0, 0], [0, 6]],
      ['a += b += c', '*', [0, 2], [0, 5]],
      ['a.b a.b', '*', [0, 1], [0, 6]],
      ['a. b.', '*', [0, 1], [0, 3]],
      // Sin palabra después del cursor, la puntuación tal cual, también la que es especial en un patrón.
      ['x ++\n++ x ++', '*', [0, 2], [1, 0]],
      ['x ++\n++ x ++', '#', [0, 2], [1, 5]],
      ['x $$\n$$ x $$', '*', [0, 2], [1, 0]],
      ['x $$\n$$ x $$', '#', [0, 2], [1, 5]],
      ['x ..\n.. x ..', '*', [0, 2], [1, 0]],
      ['x ..\n.. x ..', '*n', [0, 2], [1, 5]],
      ['x ~~\n~~ x ~~', '#', [0, 2], [1, 5]],
      // Solo blancos: nada que buscar.
      ['ab  ', '*', [0, 2], [0, 2]],
      // `\<` y `\>` también separan un emoji de lo que no es emoji.
      ['😀😀 😀', '/\\<😀\\><CR>', [0, 0], [0, 5]],
      ['x 😀😀 😀b', '/😀\\><CR>', [0, 0], [0, 4]],
      // Una marca combinante va con su letra: `\<e\>` no encuentra la «e» de «é» escrita con U+0301.
      ['x e\u0301', '/\\<e\\><CR>', [0, 0], [0, 0]],
      ['x e\u0301 e', '/\\<e\\><CR>', [0, 0], [0, 5]],
    ];
    for (const [text, keys, start, cursor] of cases) {
      expect([text, keys, run(text, keys, start).cursor]).toEqual([text, keys, cursor]);
    }
    // Miles de marcas seguidas no vuelven cuadrática la búsqueda (el lookbehind tiene tope): el resultado, no el reloj.
    const accents = 'a' + '\u0301'.repeat(10000);
    expect(run(`${accents} a`, '/\\<a\\><CR>').cursor).toEqual([0, 10002]);
    expect(run(accents, ':s/\\</|/g<CR>').text).toBe('|' + accents);
  });
});

describe('ir a un porcentaje, a una columna y cuentas en la última línea (#207)', () => {
  it('N%, N| y las cuentas de g_ y _ hacen lo mismo que Vim', () => {
    // Lo esperado salió de `loop.py vim` con el mismo texto, las mismas teclas y el mismo cursor.
    const casos: [string, string, Pos, string, Pos][] = [
      // `50%` va a la mitad del archivo, por líneas; más de 100 falla.
      ['uno\ndos\ntres\ncuatro', '50%', [0, 1], 'uno\ndos\ntres\ncuatro', [1, 0]],
      ['uno\ndos\ntres\ncuatro', '101%', [2, 1], 'uno\ndos\ntres\ncuatro', [2, 1]],
      ['uno\ndos\n  tres\ncuatro', 'd75%', [0, 1], 'cuatro', [0, 0]],
      ['uno\ndos\ntres\ncuatro', 'G25%``x', [1, 0], 'uno\ndos\ntres\nuatro', [3, 0]],
      ['uno (dos)\ntres', '2%', [1, 1], 'uno (dos)\ntres', [0, 0]],
      // `4|` va a la cuarta columna de la pantalla: un tab llega hasta el múltiplo de 8 y un emoji ocupa dos.
      ['abcdefgh', '4|x', [0, 0], 'abcefgh', [0, 3]],
      ['abcdefgh', '|x', [0, 3], 'bcdefgh', [0, 0]],
      ['abcdefgh', 'd4|', [0, 0], 'defgh', [0, 0]],
      ['abcdefgh', 'd4|', [0, 6], 'abcgh', [0, 3]],
      ['abcd', 'd9|', [0, 0], 'd', [0, 0]],
      ['abcd', 'v9|d', [0, 1], 'a', [0, 0]],
      ['abcdefgh\nab\nabcdefgh', '6|jjx', [0, 0], 'abcdefgh\nab\nabcdegh', [2, 5]],
      ['a\tbcd', '10|x', [0, 0], 'a\tbd', [0, 3]],
      ['a\tbcd', '5|x', [0, 0], 'abcd', [0, 1]],
      ['a👋bcd', '4|x', [0, 0], 'a👋cd', [0, 3]],
      ['a👋bcd', '3|x', [0, 0], 'abcd', [0, 1]],
      // En la última línea, `2g_` y `2_` no tienen adónde bajar y fallan; antes, llegan hasta donde se puede.
      ['uno\ndos', '3g_x', [0, 0], 'uno\ndo', [1, 1]],
      ['uno\ndos', '2g_x', [1, 0], 'uno\nos', [1, 0]],
      ['abcdefg\nab', '3g_k', [1, 0], 'abcdefg\nab', [0, 6]],
      ['uno\n  dos', 'd2_', [1, 3], 'uno\n  dos', [1, 3]],
      ['uno\n  dos', 'd9_', [0, 1], '', [0, 0]],
      ['uno\n  dos  ', 'd2g_kx', [1, 1], 'un\n  dos  ', [0, 1]],
      ['uno\n  dos  ', 'd2$kx', [1, 1], 'un\n  dos  ', [0, 1]],
    ];
    for (const [texto, teclas, cursor, esperado, fin] of casos) {
      const v = run(texto, teclas, cursor);
      expect([texto, teclas, v.text, v.cursor]).toEqual([texto, teclas, esperado, fin]);
    }
  });
});

describe('H, M y L: arriba, al medio y abajo de la pantalla (#207)', () => {
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad), con todo el texto a la vista.
  const cases: [string, string, Pos, string, Pos][] = [
    ['  uno\ndos\n  tres\ncuatro\n\tcinco', 'H', [3, 2], '  uno\ndos\n  tres\ncuatro\n\tcinco', [0, 2]],
    ['  uno\ndos\n  tres\ncuatro\n\tcinco', 'L', [0, 2], '  uno\ndos\n  tres\ncuatro\n\tcinco', [4, 1]],
    ['  uno\ndos\n  tres\ncuatro\n\tcinco', 'M', [0, 2], '  uno\ndos\n  tres\ncuatro\n\tcinco', [2, 2]],
    ['a\nb\nc\nd', 'M', [3, 0], 'a\nb\nc\nd', [1, 0]],
    ['a\nb\nc\nd\ne\nf', 'M', [0, 0], 'a\nb\nc\nd\ne\nf', [2, 0]],
    ['', 'M', [0, 0], '', [0, 0]],
    ['a\n  b\nc\nd', '2H', [3, 0], 'a\n  b\nc\nd', [1, 2]],
    ['a\nb\n  c\nd', '2L', [0, 0], 'a\nb\n  c\nd', [2, 2]],
    ['a\nb', '9H', [0, 0], 'a\nb', [1, 0]],
    ['a\nb', '9L', [1, 0], 'a\nb', [0, 0]],
    ['a\nb\nc\nd\ne', '4M', [0, 0], 'a\nb\nc\nd\ne', [2, 0]],
    ['a\nb\nc\nd', 'dH', [2, 0], 'd', [0, 0]],
    ['a\nb\nc\nd', 'dL', [2, 0], 'a\nb', [1, 0]],
    ['a\nb\nc\nd\ne', 'dM', [4, 0], 'a\nb', [1, 0]],
    ['a\nb\nc', 'L``', [0, 0], 'a\nb\nc', [0, 0]],
    ['a\nb\nc', 'H\'\'', [2, 0], 'a\nb\nc', [2, 0]],
    ['a\nb\nc\nd', 'vLd', [1, 0], 'a\n', [1, 0]],
    ['a\nb\nc\nd', 'VHd', [2, 0], 'd', [0, 0]],
    ['a\nb\nc\nd', '>2L.', [0, 0], '        a\n        b\n        c\nd', [0, 8]],
    ['a\nb\nc\nd', 'yHLp', [1, 0], 'a\nb\nc\nd\na\nb', [4, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('por líneas de la pantalla: gj, gk, g0, g^ y g$ (#207)', () => {
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad), con líneas que caben enteras. Con un operador, `gj` y
  // `gk` toman caracteres, no líneas, y una cuenta que se pasa mueve el cursor pero cancela el operador.
  const cases: [string, string, Pos, string, Pos][] = [
    ['uno dos\nab\ntres cuatro', '5lgjgj', [0, 0], 'uno dos\nab\ntres cuatro', [2, 5]],
    ['uno dos\nab\ntres cuatro', '$gjgj', [0, 0], 'uno dos\nab\ntres cuatro', [2, 10]],
    ['uno dos\nab\ntres cuatro', 'gk', [2, 4], 'uno dos\nab\ntres cuatro', [1, 1]],
    ['uno dos\nab\ntres cuatro', '5gj', [0, 1], 'uno dos\nab\ntres cuatro', [2, 1]],
    ['uno dos\nab\ntres cuatro', '5gk', [2, 1], 'uno dos\nab\ntres cuatro', [0, 1]],
    ['uno dos\nab\ntres cuatro', 'dgj', [0, 3], 'unob\ntres cuatro', [0, 3]],
    ['uno dos\nab\ntres cuatro', 'dgk', [2, 1], 'uno dos\nares cuatro', [1, 1]],
    ['uno dos\nab\ntres cuatro', '$dgj', [0, 0], 'uno do\ntres cuatro', [0, 5]],
    ['uno dos\nab\ntres cuatro', 'd5gj', [0, 3], 'uno dos\nab\ntres cuatro', [2, 3]],
    ['  uno dos', 'g0', [0, 5], '  uno dos', [0, 0]],
    ['  uno dos', 'g^', [0, 7], '  uno dos', [0, 2]],
    ['  uno dos', 'dg^', [0, 7], '  os', [0, 2]],
    ['  uno dos', 'dg0', [0, 5], ' dos', [0, 0]],
    ['uno dos\nab\ntres', 'g$j', [0, 0], 'uno dos\nab\ntres', [1, 1]],
    ['uno dos\nab\ntres', '2g$jx', [0, 0], 'uno dos\nab\ntre', [2, 2]],
    ['uno dos\nab\ntres', 'dg$', [0, 3], 'uno\nab\ntres', [0, 2]],
    ['uno dos\nab\ntres', '9g$', [0, 3], 'uno dos\nab\ntres', [2, 3]],
    ['uno dos\nab\ntres', 'vg$d', [0, 3], 'unoab\ntres', [0, 3]],
    ['uno dos\nab\ntres', 'vgjd', [0, 1], 'u\ntres', [0, 0]],
    ['uno dos\nab\ntres', 'vg0gU', [0, 4], 'UNO Dos\nab\ntres', [0, 0]],
    ['uno dos\nab\ntres', 'g<Down>g<Up>x', [0, 3], 'unodos\nab\ntres', [0, 3]],
    ['uno dos\nab\ntres', 'xgj.gj.', [0, 1], 'uo dos\na\nres', [2, 0]],
    ['uno 👋 dos\nab\ntres', 'g$x', [0, 0], 'uno 👋 do\nab\ntres', [0, 8]],
    ['uno dos', 'i<C-o>g$Z<Esc>', [0, 2], 'uno dosZ', [0, 7]],
    ['uno dos', 'R<C-o>g$Z<Esc>', [0, 2], 'uno dosZ', [0, 7]],
    ['uno dos\nab', 'i<C-o>2g$Z<Esc>', [0, 2], 'uno dos\nabZ', [1, 2]],
    ['ab👋', 'i<C-o>g$Z<Esc>', [0, 0], 'ab👋Z', [0, 4]],
    ['a\t', 'i<C-o>g$Z<Esc>', [0, 0], 'a\tZ', [0, 2]],
    ['uno dos\nab\ntres cuatro', '<C-v>j2g$AZ<Esc>', [0, 1], 'uno dosZ\nabZ\ntres cuatroZ', [0, 1]],
    ['uno dos\nab\ntres cuatro', 'v2g$jd', [0, 1], 'u', [0, 0]],
    ['uno dos\nab\ntres cuatro', '<C-v>2g$jd', [0, 1], 'u\na\nt', [0, 0]],
    ['uno dos\nab\ntres cuatro', '<C-v>9g$d', [0, 1], 'u\na\nt', [0, 0]],
    ['uno dos\nab\ntres cuatro', '<C-v>jg$d', [0, 1], 'u dos\na\ntres cuatro', [0, 1]],
    ['uno dos\nab\ntres cuatro', 'vg$jd', [0, 1], 'utres cuatro', [0, 1]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('I y A con texto seleccionado, con v y V (#207)', () => {
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad). Ahí los dos trabajan por líneas: `I` va al principio de la
  // primera, y `A`, después del cursor en la última; con el cursor arriba, Vim los pone en otra parte y aquí también.
  const cases: [string, string, Pos, string, Pos][] = [
    ['uno dos tres\nabc def', 'vlIX<Esc>', [0, 4], 'Xuno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'vlAX<Esc>', [0, 4], 'uno doXs tres\nabc def', [0, 6]],
    ['uno dos tres\nabc def', 'vhIX<Esc>', [0, 5], 'Xuno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'vhAX<Esc>', [0, 5], 'uno dXos tres\nabc def', [0, 5]],
    ['uno dos tres\nabc def', 'vjIX<Esc>', [0, 4], 'Xuno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'vjAX<Esc>', [0, 4], 'uno dos tres\nabc dXef', [1, 5]],
    ['uno dos tres\nabc def', 'vAX<Esc>', [0, 0], 'Xuno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'vIX<Esc>', [0, 0], 'Xuno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'v$AX<Esc>', [0, 4], 'uno dos treXs\nabc def', [0, 11]],
    ['uno dos tres\nabc def', 'vj$AX<Esc>', [0, 4], 'uno dos tres\nabc deXf', [1, 6]],
    ['uno dos tres\nabc def', 'VIX<Esc>', [0, 4], 'Xuno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'VAX<Esc>', [0, 4], 'uno dXos tres\nabc def', [0, 5]],
    ['uno dos tres\nabc def', 'VjAX<Esc>', [0, 4], 'uno dos tres\nabc dXef', [1, 5]],
    ['uno dos tres\nabc def', 'VjIX<Esc>', [1, 4], 'uno dos tres\nXabc def', [1, 0]],
    ['  uno dos tres\nabc def', 'VIX<Esc>', [0, 4], 'X  uno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'vl3IX<Esc>', [0, 4], 'XXXuno dos tres\nabc def', [0, 2]],
    ['uno dos tres\nabc def', 'v3lAab<Esc>', [0, 4], 'uno dos abtres\nabc def', [0, 9]],
    ['uno dos tres\nabc def', 'vlIX<Esc>w.', [0, 4], 'Xuno Xdos tres\nabc def', [0, 5]],
    ['uno dos tres\nabc def', 'vlAX<Esc>w.', [0, 4], 'uno doXs tXres\nabc def', [0, 10]],
    ['uno dos tres\nabc def', 'VAX<Esc>j.', [0, 4], 'uno dXos tres\nabc deXf', [1, 6]],
    ['uno dos tres\nabc def', 'vlIX<Esc>u', [0, 4], 'uno dos tres\nabc def', [0, 0]],
    ['uno dos tres\nabc def', 'vlAX<Esc>u', [0, 4], 'uno dos tres\nabc def', [0, 6]],
    ['uno dos tres\nabc def', 'vlAX<Esc>gvd', [0, 4], 'uno Xs tres\nabc def', [0, 4]],
    ['uno dos tres\nabc def', 'viwI(<Esc>gvA)<Esc>', [0, 4], '(uno do)s tres\nabc def', [0, 7]],
    ['uno dos tres\nabc def', 'viwA)<Esc>gvI(<Esc>', [0, 4], '(uno dos) tres\nabc def', [0, 0]],
    ['\nab', 'vAX<Esc>', [0, 0], 'X\nab', [0, 0]],
    ['\nab', 'vIX<Esc>', [0, 0], 'X\nab', [0, 0]],
    ['\nab', 'VAX<Esc>', [0, 0], 'X\nab', [0, 0]],
    ['ab\n\ncd', 'vjAX<Esc>', [0, 1], 'ab\nX\ncd', [1, 0]],
    ['a👋b', 'vAX<Esc>', [0, 1], 'a👋Xb', [0, 3]],
    ['a👋b', 'vlAX<Esc>', [0, 0], 'a👋Xb', [0, 3]],
    ['uno dos tres', 'vlIX<CR>Y<Esc>', [0, 4], 'X\nYuno dos tres', [1, 0]],
    ['uno dos tres', '"avlIX<Esc>"ap', [0, 4], 'Xuno dos tres', [0, 0]],
    ['abc', 'voAé<Esc>', [0, 0], 'éabc', [0, 0]],
    ['abc', 'vAé<Esc>', [0, 0], 'éabc', [0, 0]],
    ['abc', 'vlAé<Esc>', [0, 0], 'abéc', [0, 2]],
    ['abc', 'vloAé<Esc>', [0, 0], 'éabc', [0, 0]],
    ['abc\ndef', 'vjAé<Esc>', [0, 0], 'abc\nédef', [1, 0]],
    ['uno dos tres\nabc def', 'vjoAX<Esc>', [0, 4], 'uno dos tres\nXabc def', [1, 0]],
    ['uno dos tres\nabc def', 'vkAX<Esc>', [1, 4], 'uno dos tres\nXabc def', [1, 0]],
    ['uno dos tres\nabc def', 'vkAX<Esc>', [1, 0], 'uno dos tres\nXabc def', [1, 0]],
    ['uno dos tres\nabc def', 'vjoAX<Esc>', [0, 0], 'uno dos tres\nXabc def', [1, 0]],
    ['uno dos tres\nabc def', 'vjhhhoAX<Esc>', [0, 3], 'uno dos tres\nXabc def', [1, 0]],
    ['uno dos tres\nabc def', 'vjoIX<Esc>', [0, 4], 'uno Xdos tres\nabc def', [0, 4]],
    ['uno dos tres\nabc def', 'VkAX<Esc>', [1, 4], 'uno dos tres\nXabc def', [1, 0]],
    ['uno dos tres\nabc def', 'VkAX<Esc>', [1, 0], 'uno dos tres\nXabc def', [1, 0]],
    ['uno dos tres\nabc def', 'VkIX<Esc>', [1, 4], 'uno Xdos tres\nabc def', [0, 4]],
    ['uno dos tres', 'v$AX<Esc>', [0, 0], 'uno dos treXs', [0, 11]],
    ['uno dos tres', 'v$hAX<Esc>', [0, 0], 'uno dos tresX', [0, 12]],
    ['uno dos tres', 'vllllAX<Esc>', [0, 10], 'uno dos tresX', [0, 12]],
    ['uno dos tres', 'vAX<Esc>', [0, 11], 'uno dos tresX', [0, 12]],
    ['uno dos tres', 'v$oAX<Esc>', [0, 4], 'uno dXos tres', [0, 5]],
    ['uno dos tres', 'V$AX<Esc>', [0, 4], 'uno dos treXs', [0, 11]],
    ['uno dos tres', 'VAX<Esc>', [0, 11], 'uno dos tresX', [0, 12]],
    ['\tuno\nab', 'vlAX<Esc>', [0, 0], '\tuXno\nab', [0, 2]],
    ['\tuno\nab', 'vAX<Esc>', [0, 0], '\tXuno\nab', [0, 1]],
    ['\tuno\nab', 'vAX<Esc>', [0, 1], '\tuXno\nab', [0, 2]],
    ['uno\ndos\ntres\ncuatro', 'VjAX<Esc>j.', [0, 1], 'uno\ndoXs\ntres\ncuaXtro', [3, 3]],
    ['uno\ndos\ntres\ncuatro', 'VjIX<Esc>jj.', [0, 1], 'Xuno\ndos\nXtres\ncuatro', [2, 0]],
    ['uno\ndos\ntres\ncuatro', 'vjIX<Esc>jjl.', [0, 1], 'Xuno\ndos\ntXres\ncuatro', [2, 1]],
    ['uno\ndos\ntres\ncuatro', 'vjAX<Esc>j.', [0, 1], 'uno\ndoXs\ntres\ncuaXtro', [3, 3]],
    ['uno dos', 'vl3AX<Esc>w.', [0, 0], 'unXXXo dXXXos', [0, 10]],
    ['uno dos', 'vl3AX<Esc>w2.', [0, 0], 'unXXXo dXXXos', [0, 10]],
    ['uno dos', 'vl3IX<Esc>w.', [0, 0], 'XXXuno XXXdos', [0, 9]],
    ['uno\ndos', 'vjAX<Esc>u', [0, 1], 'uno\ndos', [1, 2]],
    ['uno\ndos', 'vjIX<Esc>u', [0, 1], 'uno\ndos', [0, 0]],
    ['uno\ndos', 'vjA<Esc>', [0, 1], 'uno\ndos', [1, 1]],
    ['uno\ndos', 'vlI<Esc>', [0, 1], 'uno\ndos', [0, 0]],
    ['uno\ndos', 'vlA<Esc>', [0, 0], 'uno\ndos', [0, 1]],
    ['uno\n\ndos', 'v$oAX<Esc>', [1, 0], 'uno\nX\ndos', [1, 0]],
    ['a👋b', 'vhAX<Esc>', [0, 3], 'a👋Xb', [0, 3]],
    ['uno dos', 'vwAX<Esc>`[iY<Esc>', [0, 0], 'uno dYXos', [0, 5]],
    ['abc\nabc', 'vlAX<Esc>0.', [0, 0], 'aXbXc\nabc', [0, 1]],
    ['abc\nabc', 'vlAX<Esc>j0.', [0, 0], 'abXc\naXbc', [1, 1]],
    ['abc', 'VAX<Esc>', [0, 0], 'Xabc', [0, 0]],
    ['abc\n\tx', 'vjoAX<Esc>', [0, 1], 'abc\n\tXx', [1, 1]],
    ['abc\na', 'VjAX<Esc>', [0, 2], 'abc\naX', [1, 1]],
    ['abc\ndef', 'qavlIX<Esc>jq@a', [0, 1], 'Xabc\nXdef', [1, 0]],
    ['uno dos\nabc', 'vj0AX<Esc>', [0, 4], 'uno dos\nXabc', [1, 0]],
    ['uno dos\nabc', 'vj0AX<Esc>', [0, 0], 'uno dos\nXabc', [1, 0]],
    ['uno dos\nabc', 'vj0AX<Esc>', [0, 1], 'uno dos\nXabc', [1, 0]],
    ['uno dos\nabc', 'vjAX<Esc>', [0, 0], 'uno dos\nXabc', [1, 0]],
    ['uno dos\nabc', 'vjAX<Esc>', [0, 1], 'uno dos\nabXc', [1, 2]],
    ['uno dos\nabc', 'vjlAX<Esc>', [0, 0], 'uno dos\nabXc', [1, 2]],
    ['uno dos\nabc', 'vjhAX<Esc>', [0, 2], 'uno dos\nabXc', [1, 2]],
    ['uno dos\nabc', 'vk0AX<Esc>', [1, 1], 'uno dos\nXabc', [1, 0]],
    ['uno dos\nabc', 'vk0AX<Esc>', [1, 0], 'uno dos\nXabc', [1, 0]],
    ['uno dos\nabc', 'vkAX<Esc>', [1, 1], 'uno dos\nXabc', [1, 0]],
    ['uno dos\nabc', 'vj0oAX<Esc>', [0, 3], 'uno dos\nXabc', [1, 0]],
    ['\tuno\nabc', 'vj0AX<Esc>', [0, 0], '\tuno\nXabc', [1, 0]],
    ['\tuno\nabc', 'vj0oAX<Esc>', [0, 0], '\tuno\nXabc', [1, 0]],
    ['abc\nabc', 'vAX<Esc>0.', [0, 1], 'aXbXc\nabc', [0, 1]],
    ['abc\nabc', 'vAX<Esc>0.', [0, 0], 'XXabc\nabc', [0, 0]],
    ['abc\nabc', 'vjAX<Esc>gg0.', [0, 1], 'abc\naXbXc', [1, 1]],
    ['abc\nabc', 'vjAX<Esc>gg0.', [0, 0], 'abc\nXXabc', [1, 0]],
    ['abc\n\nabc', 'vAX<Esc>j.', [0, 1], 'abXc\nX\nabc', [1, 0]],
    ['abc\nabc\n', 'vjAX<Esc>gg.', [0, 1], 'abc\naXbXc\n', [1, 1]],
    ['abc def', 'vllAX<Esc>0.', [0, 3], 'aXbc deXf', [0, 1]],
    ['abc def', 'vllhhAX<Esc>', [0, 0], 'Xabc def', [0, 0]],
    ['abc def', 'vh0AX<Esc>', [0, 2], 'Xabc def', [0, 0]],
    ['abc def', 'vh0oAX<Esc>', [0, 2], 'abcX def', [0, 3]],
    ['uno dos tres\nabc def ghi', 'v$AX<Esc>j0.', [0, 4], 'uno dos treXs\nabc def ghXi', [1, 10]],
    ['uno dos tres\nabc def ghi', 'V$AX<Esc>j0.', [0, 4], 'uno dos treXs\nabc def ghXi', [1, 10]],
    ['uno dos tres\nabc def ghi', 'v$IX<Esc>jl.', [0, 4], 'Xuno dos tres\naXbc def ghi', [1, 1]],
    ['uno\ndos\ntres\n', 'vj$AX<Esc>j0.', [0, 1], 'uno\ndoXs\ntres\nX', [3, 0]],
    ['abc\n\nxyz w', 'vAX<Esc>j0.', [1, 0], 'abc\nX\nXxyz w', [2, 0]],
    ['abc\n\nxyz w', 'v$AX<Esc>.', [1, 0], 'abc\nXX\nxyz w', [1, 0]],
    ['abc\n\nxyz w', 'vjAX<Esc>gg.', [0, 1], 'abc\nXX\nxyz w', [1, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('Retroceso y espacio pasan de línea (#207)', () => {
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad), con `whichwrap=b,s`, lo que Vim trae puesto. `h` y `l`, no.
  const cases: [string, string, Pos, string, Pos][] = [
    ['ab\ncd\n\nef', '<BS>', [1, 0], 'ab\ncd\n\nef', [0, 1]],
    ['ab\ncd\n\nef', '<BS>', [2, 0], 'ab\ncd\n\nef', [1, 1]],
    ['ab\ncd\n\nef', '<BS>', [3, 0], 'ab\ncd\n\nef', [2, 0]],
    ['ab\ncd\n\nef', '3<BS>', [1, 1], 'ab\ncd\n\nef', [0, 0]],
    ['ab\ncd\n\nef', '9<BS>', [1, 1], 'ab\ncd\n\nef', [0, 0]],
    ['ab\ncd\n\nef', '<Space>', [0, 1], 'ab\ncd\n\nef', [1, 0]],
    ['ab\ncd\n\nef', '<Space>', [1, 1], 'ab\ncd\n\nef', [2, 0]],
    ['ab\ncd\n\nef', '<Space>', [2, 0], 'ab\ncd\n\nef', [3, 0]],
    ['ab\ncd\n\nef', '3<Space>', [0, 0], 'ab\ncd\n\nef', [1, 1]],
    ['ab\ncd\n\nef', '99<Space>', [0, 0], 'ab\ncd\n\nef', [3, 1]],
    ['ab\ncd\n\nef', 'd<Space>', [0, 1], 'a\ncd\n\nef', [0, 0]],
    ['ab\ncd\n\nef', 'd3<Space>', [0, 1], 'ad\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'd<Space>', [2, 0], 'ab\ncd\nef', [2, 0]],
    ['ab\ncd\n\nef', 'd2<Space>', [2, 0], 'ab\ncd\nf', [2, 0]],
    ['ab\ncd\n\nef', 'd<BS>', [1, 0], 'abcd\n\nef', [0, 2]],
    ['ab\ncd\n\nef', 'd<BS>', [3, 0], 'ab\ncd\nef', [2, 0]],
    ['ab\ncd\n\nef', 'd2<BS>', [1, 0], 'acd\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'c<BS>X<Esc>', [1, 0], 'abXcd\n\nef', [0, 2]],
    ['ab\ncd\n\nef', 'c<Space>X<Esc>', [0, 1], 'aX\ncd\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'c2<Space>X<Esc>', [0, 1], 'aX\ncd\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'y2<Space>P', [0, 1], 'abb\ncd\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'v<Space>d', [0, 1], 'acd\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'v2<Space>d', [0, 1], 'ad\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'v<BS>d', [1, 0], 'abd\n\nef', [0, 2]],
    ['ab\ncd\n\nef', 'v2<BS>d', [1, 0], 'ad\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'V<BS>d', [1, 0], '\nef', [0, 0]],
    ['ab\ncd\n\nef', '<C-v><BS>d', [1, 0], '\n\n\nef', [0, 0]],
    ['ab\ncd\n\nef', 'g~2<Space>', [0, 1], 'aB\ncd\n\nef', [0, 1]],
    ['ab\ncd\n\nef', 'g~<BS>', [1, 0], 'aB\ncd\n\nef', [0, 1]],
    ['ab\ncd', '<BS>', [0, 0], 'ab\ncd', [0, 0]],
    ['ab\ncd', '<Space>', [1, 1], 'ab\ncd', [1, 1]],
    ['ab\ncd', 'd<Space>', [1, 1], 'ab\nc', [1, 0]],
    ['ab\ncd', 'd5<Space>', [1, 1], 'ab\nc', [1, 0]],
    ['a👋\n👋b', '<Space><Space><Space>x', [0, 0], 'a👋\n👋', [1, 0]],
    ['a👋\n👋b', '<BS>x', [1, 0], 'a\n👋b', [0, 0]],
    ['ab\ncd', 'l<Space>.', [0, 0], 'ab\ncd', [1, 0]],
    ['ab\ncd', '><Space>', [0, 1], '    ab\ncd', [0, 4]],
    ['ab\ncd', '><BS>', [1, 0], '    ab\ncd', [0, 4]],
    ['ab\ncd', '$<Space>k', [0, 0], 'ab\ncd', [0, 0]],
    ['ab\ncd', 'h', [1, 0], 'ab\ncd', [1, 0]],
    ['ab\ncd', 'l', [0, 1], 'ab\ncd', [0, 1]],
    ['ab\ncd\n\nef', 'y<BS>P', [1, 0], 'abb\ncd\n\nef', [0, 1]],
    ['  ab\n  cd', 'd<BS>', [1, 0], '  ab  cd', [0, 4]],
    ['ab\ncd\nef', 'd4<BS>', [2, 0], 'abef', [0, 2]],
    ['ab\ncd\nef', 'gu<BS>', [2, 0], 'ab\ncd\nef', [1, 1]],
    ['ab\ncd\nef', '>3<Space>', [0, 1], '    ab\n    cd\nef', [0, 4]],
    ['ab\ncd\nef', 'd9<Space>', [1, 0], 'ab', [0, 0]],
    ['ab\ncd\nef', 'v9<Space>d', [1, 0], 'ab\n', [1, 0]],
    ['ab\ncd\nef', '<C-v><Space><Space><Space>d', [0, 0], 'b\nd\nef', [0, 0]],
    ['ab\ncd\nef', 'd<BS>.', [2, 0], 'ab\ncef', [1, 1]],
    ['ab\ncd\nef', 'd3<Space>.', [0, 0], 'ef', [0, 0]],
    ['ab\ncd', 'i<C-o><BS>X<Esc>', [1, 0], 'abX\ncd', [0, 2]],
    ['ab\ncd', 'R<C-o><BS>X<Esc>', [1, 0], 'abX\ncd', [0, 2]],
    ['ab\ncd', 'i<C-o>2<BS>X<Esc>', [1, 0], 'aXb\ncd', [0, 1]],
    ['ab\ncd', 'i<C-o>y<BS>X<Esc>', [1, 0], 'abX\ncd', [0, 2]],
    ['ab\ncd\n\nef', 'd3<BS>p', [1, 0], 'cd\nab\n\nef', [1, 0]],
    ['ab\ncd\n\nef', 'c3<BS>X<Esc>p', [1, 0], 'Xcd\nab\n\nef', [1, 0]],
    ['ab\n cd\n\nef', 'd3<BS>p', [1, 0], ' cd\nab\n\nef', [1, 0]],
    [' ab\ncd\n\nef', 'c4<BS>X<Esc>p', [1, 0], 'Xcd\n ab\n\nef', [1, 1]],
    ['ab\ncd\nef', 'd6<BS>p', [2, 0], 'ef\nab\ncd', [1, 0]],
    ['ab\ncd\nef', 'd2<BS>P', [2, 0], 'ab\ncd\nef', [1, 1]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('gi, gI y la marca del último texto escrito (#207)', () => {
  // Lo esperado sale de `loop.py vim`.
  const cases: [string, string, Pos, string, Pos][] = [
    ['uno dos\ntres', 'iX<Esc>jgiY<Esc>', [0, 4], 'uno XYdos\ntres', [0, 5]],
    ['uno dos\ntres', 'AX<Esc>ggjgiY<Esc>', [0, 4], 'uno dosXY\ntres', [0, 8]],
    ['uno dos\ntres', 'gIX<Esc>', [0, 4], 'Xuno dos\ntres', [0, 0]],
    ['  uno dos\ntres', 'gIX<Esc>', [0, 4], 'X  uno dos\ntres', [0, 0]],
    ['  uno dos\ntres', '3gIX<Esc>j.', [0, 4], 'XXX  uno dos\nXXXtres', [1, 2]],
    ['uno dos\ntres', 'giX<Esc>', [0, 4], 'uno Xdos\ntres', [0, 4]],
    ['uno dos\ntres', 'iX<Esc>j3giY<Esc>', [0, 4], 'uno XYYYdos\ntres', [0, 7]],
    ['uno dos\ntres', 'iX<Esc>jgiY<Esc>k0.', [0, 4], 'Yuno XYdos\ntres', [0, 0]],
    ['uno dos\ntres', 'iX<Esc>uwgiY<Esc>', [0, 4], 'uno dYos\ntres', [0, 5]],
    ['uno dos\ntres', 'iX<Esc>:1d<CR>giY<Esc>', [0, 4], 'Ytres', [0, 0]],
    ['uno dos\ntres', 'jiX<Esc>kddgiY<Esc>', [0, 2], 'trXYes', [0, 3]],
    ['uno dos\ntres', 'jiX<Esc>kOZ<Esc>jjgiY<Esc>', [0, 2], 'ZY\nuno dos\ntrXes', [0, 1]],
    ['uno dos\ntres', 'AXY<Esc>0D:s/^/a/<CR>giZ<Esc>', [0, 2], 'aZ\ntres', [0, 1]],
    ['uno dos\ntres', 'cwab<Esc>jgiY<Esc>', [0, 4], 'uno abY\ntres', [0, 6]],
    ['uno dos\ntres', 'RXY<Esc>jgiY<Esc>', [0, 1], 'uXYY dos\ntres', [0, 3]],
    ['uno dos\ntres', 'iab<Left>c<Esc>jgiY<Esc>', [0, 1], 'uacYbno dos\ntres', [0, 3]],
    ['uno dos\ntres', 'ia<CR>b<Esc>gggiY<Esc>', [0, 1], 'ua\nbYno dos\ntres', [1, 1]],
    ['uno dos\ntres', 'iX<Esc>jgiY<Esc>u', [0, 4], 'uno Xdos\ntres', [0, 5]],
    ['uno dos\ntres', 'i<Esc>jgiY<Esc>', [0, 4], 'uno Ydos\ntres', [0, 4]],
    ['uno dos\ntres', 'iX<Esc>xjgiY<Esc>', [0, 4], 'uno dYos\ntres', [0, 5]],
    ['uno dos\ntres', 'iX<Esc>0xjgiY<Esc>', [0, 4], 'no XdYos\ntres', [0, 5]],
    ['uno dos\ntres', 'iX<Esc>j`^x', [0, 4], 'uno Xos\ntres', [0, 5]],
    ['uno dos\ntres', 'V~', [0, 4], 'UNO DOS\ntres', [0, 0]],
    ['uno dos\ntres', 'Vgu', [0, 4], 'uno dos\ntres', [0, 0]],
    ['uno dos\ntres', 'VjU', [0, 4], 'UNO DOS\nTRES', [0, 0]],
    ['uno dos\ntres', 'jVkU', [0, 4], 'UNO DOS\nTRES', [0, 4]],
    ['uno dos\ntres', 'jVkoU', [0, 4], 'UNO DOS\nTRES', [0, 0]],
    ['uno dos\ntres', 'g~~', [0, 4], 'UNO DOS\ntres', [0, 0]],
    ['uno dos\ntres', 'g~j', [0, 4], 'UNO DOS\nTRES', [0, 4]],
    ['uno dos\ntres', 'jg~k', [0, 2], 'UNO DOS\nTRES', [0, 2]],
    ['  uno dos\ntres', 'V~', [0, 4], '  UNO DOS\ntres', [0, 0]],
    ['uno dos\ntres', 'V~j.', [0, 4], 'UNO DOS\nTRES', [1, 0]],
    ['uno dos\ntres', 'iX<Esc>jyl:s/t/\\r/<CR>giY<Esc>', [0, 4], 'uno XYdos\n\nres', [0, 5]],
    ['uno dos\ntres', 'AX<C-o>0a<Esc>jgiY<Esc>', [0, 1], 'aYuno dosX\ntres', [0, 1]],
    ['uno dos\ntres', 'iX<C-o>j<Esc>gggiY<Esc>', [0, 1], 'uXno dos\ntrYes', [1, 2]],
    ['uno dos\ntres', 'iX<Esc>kJgiY<Esc>', [1, 1], 'uno dos tXYres', [0, 10]],
    ['uno dos\ntres', 'A<CR><Esc>gg3gIab<Esc>u', [0, 1], 'uno dos\n\ntres', [0, 0]],
    ['uno 👋dos\ntres', 'a👋<Esc>jgiY<Esc>', [0, 4], 'uno 👋👋Ydos\ntres', [0, 8]],
    ['uno dos\ntres', 'Vjg~', [0, 4], 'UNO DOS\nTRES', [0, 0]],
    ['uno dos\ntres', 'Vg~', [0, 4], 'UNO DOS\ntres', [0, 0]],
    ['uno dos\ntres', 'iX<Esc>jgi<Esc>.', [0, 4], 'uno Xdos\ntres', [0, 3]],
    ['uno dos\ntres', 'jA<C-o>giY<Esc>', [0, 4], 'uno dos\ntresY', [1, 4]],
    ['uno dos\ntres', 'iX<Esc>jqqgiY<Esc>qj@q', [0, 4], 'uno XYYdos\ntres', [0, 6]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('Una marca después del final cae en el último carácter (#207)', () => {
  // Lo esperado sale de `loop.py vim`.
  const cases: [string, string, Pos, string, Pos][] = [
    ['abc\ndef', 'AX<Esc>0Vg~gié<Esc>', [0, 2], 'ABCxé\ndef', [0, 4]],
    ['abc\ndef', 'iX<Esc>0Vg~gié<Esc>', [0, 2], 'ABxéC\ndef', [0, 3]],
    ['abc\ndef', 'iX<Esc>0g~~gié<Esc>', [0, 2], 'ABxéC\ndef', [0, 3]],
    ['abcd ef', 'fdmxhD0d`x', [0, 0], 'b', [0, 0]],
    ['abcd ef', 'fdmx0ld$0d`x', [0, 0], 'a', [0, 0]],
    ['abcd ef', 'fdmx0ld$0v`xy', [0, 0], 'a', [0, 0]],
    ['abcd ef', 'A<Esc>0d`^', [0, 0], 'f', [0, 0]],
    ['abcd ef', 'A<Esc>0v`^d', [0, 0], '', [0, 0]],
    ['abcd ef', 'A<Esc>0y`^P', [0, 0], 'abcd eabcd ef', [0, 5]],
    ['abcd e👋', 'A<Esc>0d`^', [0, 0], '👋', [0, 0]],
    ['abcd ef', 'V<Esc>0d`>', [0, 0], 'f', [0, 0]],
    ['abcd ef', 'V<Esc>0v`>d', [0, 0], '', [0, 0]],
    ['uno dos\ntres\ncuatro', 'llVj~j.', [0, 0], 'UNO DOS\ntres\nCUATRO', [1, 0]],
    ['uno dos\ntres\ncuatro', 'llVjo~u.', [0, 0], 'UNO DOS\nTRES\ncuatro', [0, 2]],
    ['uno dos\ntres\ncuatro', 'Vj~jll.u', [0, 0], 'UNO DOS\nTRES\ncuatro', [1, 2]],
    ['uno', 'A<Esc>0ld\'^', [0, 0], '', [0, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('bloque visual: > < J S R gp y objetos de texto (#207)', () => {
  // Lo esperado sale de `loop.py vim`.
  const cases: [string, string, Pos, string, Pos][] = [
    ['abc def\nghi jkl\nmno', 'lvjJgvd', [0, 0], 'ai jkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'lVjJgvd', [0, 0], 'mno', [0, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jJgv<Esc>', [0, 0], 'abc def ghi jkl\nmno', [0, 9]],
    ['abc def\nghi jkl\nmno', 'lvjJgv<Esc>', [0, 0], 'abc def ghi jkl\nmno', [0, 9]],
    ['abc def\nghi jkl\nmno', 'lvjjJgv<Esc>', [0, 0], 'abc def ghi jkl mno', [0, 17]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jlgJgv<Esc>', [0, 0], 'abc defghi jkl\nmno', [0, 9]],
    ['abc def\nghi jkl\nmno', 'lVjSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jjSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno', 'll<C-v>jhSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno', 'jll<C-v>khSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 1]],
    ['abc def\nghi jkl\nmno', 'jl<C-v>klSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 2]],
    ['abc def\nghi jkl\nmno', 'l<C-v>SX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [0, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jSX<Esc>jp.u', [0, 0], 'X\nmno\nabc def\nghi jkl', [2, 0]],
    ['abc def\nghi jkl\nmno\nx\ny', 'l<C-v>jSX<Esc>jl.u', [0, 0], 'X\nmno\nx\ny', [2, 0]],
    ['abc def\nghi jkl\nmno\nx', 'jl<C-v>jSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno\nx', [2, 0]],
    ['abc def\nghi jkl\nmno', 'll2ccX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 2]],
    ['abc def\nghi jkl\nmno', 'llcjX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 2]],
    ['abc def\nghi jkl\nmno', 'jllckX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 2]],
    ['abc def\nghi jkl\nmno', 'llVjcX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno', 'JllvJgv<Esc>', [0, 0], 'abc def ghi jkl mno', [0, 9]],
    ['abc def\nghi jkl\nmno', 'jlvl<Esc>kJgv<Esc>', [0, 0], 'abc def ghi jkl\nmno', [0, 10]],
    ['abc def\nghi jkl\nmno', 'jjlvl<Esc>kkJgv<Esc>', [0, 0], 'abc def ghi jkl\nmno', [1, 2]],
    ['abc def\n   ghi jkl\nmno', 'jlvll<Esc>kJgv<Esc>', [0, 0], 'abc def ghi jkl\nmno', [0, 8]],
    ['abc def\nghi jkl\nmno', 'jlvl<Esc>kJugv<Esc>', [0, 0], 'abc def\nghi jkl\nmno', [1, 2]],
    ['abc def\nghi jkl\nmno', 'jlvl<Esc>:1,2j<CR>gv<Esc>', [0, 0], 'abc def ghi jkl\nmno', [0, 10]],
    ['abc def\nghi jkl\nmno', 'l<C-v>j>', [0, 0], 'a    bc def\ng    hi jkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jl3>', [0, 0], 'a            bc def\ng            hi jkl\nmno', [0, 1]],
    ['abc   def\nghi jkl\nmno', 'lll<C-v>j<', [0, 0], 'abcdef\nghijkl\nmno', [0, 3]],
    ['abc         def\nghi jkl\nmno', 'lll<C-v>j2<', [0, 0], 'abc def\nghijkl\nmno', [0, 3]],
    ['abc\tdef\nghi jkl\nmno', 'lll<C-v>j<', [0, 0], 'abc def\nghijkl\nmno', [0, 3]],
    ['abc\tdef\nghi jkl\nmno', 'lll<C-v>j>', [0, 0], 'abc         def\nghi     jkl\nmno', [0, 3]],
    ['abc\t def\nghi\t\tjkl\nmno', 'lll<C-v>j>', [0, 0], 'abc          def\nghi                 jkl\nmno', [0, 3]],
    ['\tabc\n\t\tdef', 'll<C-v>j>', [0, 0], '            abc\n                    def', [0, 1]],
    ['\tabc\n\t\tdef', '<C-v>j>', [0, 0], '            abc\n                    def', [0, 0]],
    ['\tabc\n\t\tdef', '<C-v>j<', [0, 0], '    abc\n\t    def', [0, 0]],
    ['  abc\n    def\n', '<C-v>jj<', [0, 0], 'abc\ndef\n', [0, 0]],
    ['abcdef\nab\nabcdef', 'lll<C-v>jj>', [0, 0], 'abc    def\nab\nabc    def', [0, 3]],
    ['abcdef\nabc\nabcdef', 'lll<C-v>jj>', [0, 0], 'abc    def\nabc    \nabc    def', [0, 3]],
    ['abcdef\nabcd\nabcdef', 'lll<C-v>jj>j.', [0, 0], 'abc    def\nabc        d\nabc        def', [1, 3]],
    ['abcdef\nabcd\nabcdef', 'lll<C-v>jj>u', [0, 0], 'abcdef\nabcd\nabcdef', [0, 3]],
    ['abcdef\nabcd\nabcdef', 'lll<C-v>jj>gvd', [0, 0], 'abc   def\nabc   d\nabc   def', [0, 3]],
    ['abc def\nabcd\nabcdef', 'l<C-v>j$>', [0, 0], 'a    bc def\na    bcd\nabcdef', [0, 1]],
    ['a👋c def\nabcd\nabcdef', 'll<C-v>j>', [0, 0], 'a👋    c def\nabc    d\nabcdef', [0, 3]],
    ['a👋c def\nabcd\nabcdef', 'l<C-v>j>', [0, 0], 'a    👋c def\na    bcd\nabcdef', [0, 1]],
    ['a  def\na    bcd\nabcdef', 'l<C-v>j<j.', [0, 0], 'adef\nabcd\nabcdef', [1, 1]],
    ['a  def\na    bcd\nabcdef', 'lj<C-v>k<', [0, 0], 'adef\nabcd\nabcdef', [0, 1]],
    ['a  def\na    bcd\nabcdef', 'llj<C-v>kh>', [0, 0], 'a      def\na        bcd\nabcdef', [0, 1]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jJ', [0, 0], 'abc def ghi jkl\nmno', [0, 7]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jjgJ', [0, 0], 'abc defghi jklmno', [0, 14]],
    ['abc def\nghi jkl\nmno', 'l<C-v>J', [0, 0], 'abc def ghi jkl\nmno', [0, 7]],
    ['abc def\nghi jkl\nmno\nx', 'l<C-v>jJj.', [0, 0], 'abc def ghi jkl\nmno x', [1, 3]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jSX<Esc>p', [0, 0], 'X\nabc def\nghi jkl\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jRX<Esc>p', [0, 0], 'X\nabc def\nghi jkl\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno\nx\ny', 'l<C-v>jSX<Esc>j.', [0, 0], 'X\nX\ny', [1, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jSX<Esc>gvd', [0, 0], 'X\nmo', [0, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jJgvd', [0, 0], 'ai jkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jJu', [0, 0], 'abc def\nghi jkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'jl<C-v>kJ', [0, 0], 'abc def ghi jkl\nmno', [0, 7]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jgpx', [0, 0], 'a def\ngi jkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'ylwl<C-v>jgp', [0, 0], 'abc daf\nghi jal\nmno', [0, 6]],
    ['abc def\nghi jkl\nmno', 'yl<C-v>jlgPix<Esc>', [0, 0], 'axc def\nai jkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'yyl<C-v>jlgpix<Esc>', [0, 0], 'a def\ng jkl\nabc def\nxmno', [3, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jlyw<C-v>jgpix<Esc>', [0, 0], 'abc bcef\nghi hixkl\nmno', [1, 6]],
    ['abc def\nghi jkl\nmno', '<C-v>iwd', [0, 0], ' def\nghi jkl\nmno', [0, 0]],
    ['abc def\nghi jkl\nmno', '<C-v>jiwd', [0, 0], ' def\n jkl\nmno', [0, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jiwd', [0, 0], 'a def\ng jkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jawd', [0, 0], 'adef\ngjkl\nmno', [0, 1]],
    ['abc def\nghi jkl\nmno', 'l<C-v>ipd', [0, 0], '', [0, 0]],
    ['f(abc, def)\nghi jkl\nmno', 'll<C-v>i(d', [0, 0], 'f()\nghi jkl\nmno', [0, 2]],
    ['f(abc,\n def)\nghi jkl\nmno', 'll<C-v>i(d', [0, 0], 'f()\nghi jkl\nmno', [0, 2]],
    ['f("abc")\nghi jkl\nmno', 'lll<C-v>i"d', [0, 0], 'f("")\nghi jkl\nmno', [0, 3]],
    ['a. b c. d\nghi jkl\nmno', 'lll<C-v>isd', [0, 0], 'a.  d\nghi jkl\nmno', [0, 3]],
    ['<a>bcd</a>\nghi jkl\nmno', 'llll<C-v>itd', [0, 0], '<a></a>\nghi jkl\nmno', [0, 3]],
    ['abc def\nghi jkl\nmno', 'll2ccX<Esc>u<C-r>', [0, 0], 'X\nmno', [1, 2]],
    ['abc def\nghi jkl\nmno', 'll2ccX<Esc>.u', [0, 0], 'X\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno\nx', 'll2ccX<Esc>jl.u', [0, 0], 'X\nmno\nx', [2, 0]],
    ['abc def\n\nmno\nx', 'll2ccX<Esc>u', [0, 0], 'abc def\n\nmno\nx', [1, 0]],
    ['  abc def\n    ghi jkl\nmno', 'Vjc<Esc>u<C-r>', [0, 3], '\nmno', [1, 0]],
    ['abc def\nghi jkl\nmno\nx\ny', 'l<C-v>jJjl.u', [0, 0], 'abc def ghi jkl\nmno\nx\ny', [1, 2]],
    ['abc def\nghi jkl\nmno\nx\ny', 'l<C-v>jjgJjl.u', [0, 0], 'abc defghi jklmno\nx\ny', [1, 0]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jJ..l', [0, 0], 'abc def ghi jkl mno', [0, 16]],
    ['abc def\nghi jkl\nmno', 'l<C-v>jJjJ', [0, 0], 'abc def ghi jkl\nmno', [1, 2]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('un párrafo con varias filas elegidas solo corre el cursor (#207)', () => {
  // Lo esperado sale de `loop.py vim`.
  const cases: [string, string, Pos, string, Pos][] = [
    ['ab cd\nef gh\nij\n\nkl\nmn', 'lvjipd', [0, 0], 'aj\n\nkl\nmn', [0, 1]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'lvjipipd', [0, 0], 'akl\nmn', [0, 1]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'lvjapd', [0, 0], 'akl\nmn', [0, 1]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'lVjapd', [0, 0], 'kl\nmn', [0, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'lvlipd', [0, 0], '\nkl\nmn', [0, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'jjlvkipd', [0, 0], '\n\nkl\nmn', [0, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'jjvkoipd', [0, 0], 'ab cd\nkl\nmn', [1, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'l<C-v>jipd', [0, 0], ' cd\n gh\n\n\nkl\nmn', [0, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'l<C-v>japd', [0, 0], ' cd\n gh\n\n\nkl\nmn', [0, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'l<C-v>lipd', [0, 0], '\nkl\nmn', [0, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'jjl<C-v>kipd', [0, 0], ' cd\n gh\n\n\nkl\nmn', [0, 0]],
    ['ab cd\nef gh\nij\n\nkl\nmn', 'l<C-v>j2ipd', [0, 0], ' cd\n gh\n\n\nkl\nmn', [0, 0]],
    ['ab cd\nef gh\nij', 'jjl<C-v>kipipd', [0, 0], ' cd\n gh\n', [0, 0]],
    ['ab cd\nef gh\nij', 'l<C-v>jjipl<Esc>', [0, 0], 'ab cd\nef gh\nij', [2, 1]],
    ['ab cd\nef gh\nij', 'vj$ity', [0, 0], 'ab cd\nef gh\nij', [0, 0]],
    ['ab cd\nef gh\nij', '<C-v>j$itjd', [0, 0], 'cd\ngh\n', [0, 0]],
    ['ab cd\nef gh\nijabc', 'v$itjd', [0, 0], 'ijabc', [0, 0]],
    ['  ab cd\nef gh\nij', 'yyj<C-v>jgp', [0, 0], '  ab cd\nf gh\nj\n  ab cd', [3, 0]],
    ['  ab cd\nef gh\nij', 'jyy<C-v>j2gp', [0, 0], '  ab cd\nf gh\nj\nef gh\nef gh', [4, 0]],
    ['ab\ncd\nef', 'jvjJ.', [0, 0], 'ab\ncd ef', [1, 0]],
    ['ab\ncd\nef', 'jvjJvhy.', [0, 0], 'ab\ncd ef', [1, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('de la revisión: comillas y párrafos en visual, y gv y u tras un cambio de varias líneas (#207)', () => {
  // Lo esperado sale de `loop.py vim`.
  const cases: [string, string, Pos, string, Pos][] = [
    ['uno\n\n\ndos tres', '<C-v>ipipd', [0, 0], 'dos tres', [0, 0]],
    ['uno\n\n\ndos tres', 'vipipd', [0, 0], 'dos tres', [0, 0]],
    ['uno\n\n\ndos tres', 'V2ipd', [0, 0], '', [0, 0]],
    ['uno\n\n\ndos tres', 'v2ipd', [0, 0], 'dos tres', [0, 0]],
    ['uno\n\n\ndos tres', 'v3ipd', [0, 0], '', [0, 0]],
    ['uno\n\n\ndos tres', 'Vipd', [0, 0], 'dos tres', [0, 0]],
    ['uno\n\n\ndos tres', 'Vapd', [0, 0], '', [0, 0]],
    ['uno\n\n\ndos tres', 'vapapd', [0, 0], '', [0, 0]],
    ['uno\nx\n\n\ndos tres\ny\n\nz', 'vipd', [0, 0], '\n\ndos tres\ny\n\nz', [0, 0]],
    ['uno\nx\n\n\ndos tres\ny\n\nz', 'V2ipd', [0, 0], 'dos tres\ny\n\nz', [0, 0]],
    ['uno\nx\n\n\ndos tres\ny\n\nz', 'V2apd', [0, 0], 'z', [0, 0]],
    ['uno\nx\n\n\ndos tres\ny\n\nz', 'v2ipd', [1, 0], 'dos tres\ny\n\nz', [0, 0]],
    ['uno\nx\n\n\ndos tres\ny\n\nz', 'v2ipd', [2, 0], 'uno\nx\n\nz', [2, 0]],
    ['uno\nx\n\n\ndos tres\ny\n\nz', 'vipipd', [7, 0], 'uno\nx\n\n\ndos tres\ny\n', [6, 0]],
    ['uno\n\ndos', 'd2ip', [0, 0], 'dos', [0, 0]],
    ['uno\n\ndos', 'd3ip', [0, 0], '', [0, 0]],
    ['uno\n\ndos', 'vipd', [1, 0], 'uno\ndos', [1, 0]],
    ['uno\n\ndos', 'vipipd', [1, 0], 'uno', [0, 0]],
    ['uno\n\ndos', 'Vapapd', [2, 0], 'uno', [0, 0]],
    ['a "x y" b\nc "z w" d', '<C-v>ji"d', [0, 0], ' "x y" b\n "z w" d', [0, 0]],
    ['a "x y" b\nc "z w" d', 'vji"d', [0, 0], ' "z w" d', [0, 0]],
    ['a "x y" b\nc "z w" d', 'Vji"d', [0, 0], '', [0, 0]],
    ['a "x y" b\nc "z w" d', 'vli"d', [0, 0], 'a "" b\nc "z w" d', [0, 3]],
    ['a "x y" b\nc "z w" d', 'v$i"d', [0, 0], 'c "z w" d', [0, 0]],
    ['a "x y" b\nc "z w" d', 'v$ji"jd', [0, 0], '', [0, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'l<C-v>jjSX<Esc>gv<Esc>', [0, 0], 'X\nstu vwx\nyz ab', [1, 1]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'l<C-v>jjSX<Esc>gvd', [0, 0], 'X\nsu vwx\nyz ab', [0, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'VjjcX<Esc>gvd', [0, 0], 'yz ab', [0, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'jVjjcX<Esc>gvd', [0, 0], 'abc def', [0, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'jjVjj<Esc>gg3ccX<Esc>gvd', [0, 0], 'X', [0, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'jVjjjo<Esc>gg3ccX<Esc>gv<Esc>', [0, 0], 'X\nstu vwx\nyz ab', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'VjcX<Esc>jll.u', [0, 0], 'X\nmno pqr\nstu vwx\nyz ab', [2, 2]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'llvjSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'llvjjhCX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'lljjvkkSX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', [1, 2]],
    ['abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', 'lljvkhRX<Esc>u', [0, 0], 'abc def\nghi jkl\nmno pqr\nstu vwx\nyz ab', [1, 1]],
    ['uno\nx\ny\n\nz', 'jVipd', [0, 0], '\nz', [0, 0]],
    ['uno\nx\ny\n\n\nz', 'jjjjVipd', [0, 0], 'uno\nx\ny\nz', [3, 0]],
    ['uno\nx\ny\n\n\nz', 'jjjjVapd', [0, 0], 'uno\nx\ny', [2, 0]],
    ['uno\nx\ny\n\n\nz', 'jjjVapd', [0, 0], 'uno\nx\ny', [2, 0]],
    ['uno\nx\ny\n\n\nz', 'VipipipipJ', [0, 0], 'uno x y z', [0, 7]],
    ['  \nx', 'vapapd', [1, 0], '', [0, 0]],
    ['uno dos tres\nx y', '<C-v>j$i"d', [0, 2], 'undos tres\nx ', [0, 2]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('repetir una sustitución (como Vim)', () => {
  // `&`, `g&`, `:&&`, `:s` sin patrón, `~`, las opciones y lo vacío con `g`.
  const cases: [string, string, Pos, string, Pos][] = [
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/g<CR>j&', [0, 0], 'X bar X\nbar X\nfin foo foo', [1, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/g<CR>jjg&', [0, 0], 'X bar X\nbar X\nfin X X', [2, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/<CR>2&', [0, 0], 'X bar X\nbar X\nfin foo foo', [1, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/<CR>jj&u', [0, 0], 'X bar foo\nbar foo\nfin foo foo', [2, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/g<CR>:%&&<CR>', [0, 0], 'X bar X\nbar X\nfin X X', [2, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/<CR>:%sg<CR>', [0, 0], 'X bar X\nbar X\nfin X X', [2, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/<CR>/bar<CR>g&', [0, 0], 'X X foo\nX foo\nfin foo foo', [1, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':s/foo/X/<CR>:s/bar/~~/<CR>', [0, 0], 'X XX foo\nbar foo\nfin foo foo', [0, 0]],
    ['foo foo foo', ':s/foo/~x/<CR>&', [0, 0], 'x xx foo', [0, 0]],
    ['foo\nfoo a', ':s/o/0/<CR>:g/a/&&<CR>', [0, 0], 'f0o\nfoo 0', [1, 0]],
    ['foo bar foo\nbar foo\nfin foo foo', ':%s/foo/X/gn<CR>x', [1, 4], 'foo bar foo\nar foo\nfin foo foo', [1, 0]],
    ['foo bar foo\nbar foo', ':s/foo/X/g 2<CR>x', [0, 4], 'X bar X\nar X', [1, 0]],
    ['foo bar foo\nbar foo', ':s/foo/X/z<CR>x', [0, 4], 'foo ar foo\nbar foo', [0, 4]],
    ['foo bar foo\nbar foo', '&x', [0, 4], 'foo ar foo\nbar foo', [0, 4]],
    ['axb\nxx\n\nx a', ':%s/x*/-/g<CR>', [0, 0], '-a-b\n-\n-\n- -a', [3, 0]],
    ['foo a\nfoo a\nba', '?f<CR>:g/a/s/o/0/<CR>nx', [1, 0], 'f0o a\nf0 a\nba', [1, 2]],
    ['foo ab\nfoo a\nzab', ':v/b/d<CR>nx', [0, 0], 'foo ab\nza', [1, 1]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe(':sort con opciones, go, gM, dv y dV (como Vim)', () => {
  // Y `{` y `}` que se quedan donde están, que no cortan la macro.
  const cases: [string, string, Pos, string, Pos][] = [
    ['  b\n a\n C\na', ':sort<CR>x', [2, 1], '  \n C\n a\na', [0, 1]],
    ['b\na\nc\na', ':sort u<CR>', [2, 0], 'a\nb\nc', [0, 0]],
    ['a\nA\nb\nB', ':sort! iu<CR>', [2, 0], 'B\nA', [0, 0]],
    ['x2\ny\nz-3\nw2\nq', ':sort nu<CR>', [2, 0], 'y\nq\nz-3\nx2\nw2', [0, 0]],
    ['x2\ny\nz-3\nw2', ':sort! n<CR>', [2, 0], 'w2\nx2\nz-3\ny', [0, 0]],
    ['a\nb\nc', ':2sort<CR>x', [0, 0], '\nb\nc', [0, 0]],
    ['b\na\nc\nd', ':1,2sort<CR>u', [3, 0], 'b\na\nc\nd', [0, 0]],
    ['foo bar foo\nbar foo', '15go', [0, 0], 'foo bar foo\nbar foo', [1, 2]],
    ['ñandú é\nx y', '8gox', [0, 0], 'ñandúé\nx y', [0, 5]],
    ['foo bar foo\nbar foo', 'dgo', [1, 3], ' foo', [0, 0]],
    ['a\tb\tcd', '75gM', [0, 0], 'a\tb\tcd', [0, 3]],
    ['abcdef\nabcdefgh', 'dgM', [0, 0], 'def\nabcdefgh', [0, 0]],
    ['foo bar\nb', 'dvj', [0, 2], 'fo\nb', [0, 1]],
    ['foo bar\nb', 'dVw', [0, 2], 'b', [0, 0]],
    ['foo bar\nbaz', 'dve', [0, 2], 'for\nbaz', [0, 2]],
    ['foo bar\nbaz', 'dvb', [0, 5], 'foo r\nbaz', [0, 4]],
    ['foo bar baz\nx', 'dvw', [0, 8], 'foo bar z\nx', [0, 8]],
    ['foo bar baz\nx y', 'dv2l.', [0, 2], 'fobaz\nx y', [0, 2]],
    ['foo bar baz\nx y', 'dvd', [0, 4], 'bar baz\nx y', [0, 0]],
    ['foo a\n\nfoo a', 'dvj', [1, 0], 'foo a\nfoo a', [1, 0]],
    ['a "b c" d', 'dva"', [0, 3], 'a ', [0, 1]],
    ['uno\n    }\n}', 'dv}', [1, 2], 'uno\n}', [1, 0]],
    ['uno\ndos', ':norm {x<CR>', [0, 0], 'no\ndos', [0, 0]],
    ['uno\ndos', ':norm }x<CR>', [1, 2], 'uno\ndo', [1, 1]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('repetir no cambia lo buscado, y las opciones pegadas (como Vim)', () => {
  // Lo que encontró la revisión: `n` sigue en lo último buscado, y `:sortu` no es un comando.
  const cases: [string, string, Pos, string, Pos][] = [
    ['a b\nc a\nA b\na d\nb a', ':s/a/x/<CR>?b<CR>&nx', [0, 0], 'x b\nc a\nA \na d\nb x', [2, 1]],
    ['a b\nc a\nA b\na d\nb a', ':s/a/x/<CR>?b<CR>:%&&<CR>nx', [0, 0], 'x b\nc x\nA \nx d\nb x', [2, 1]],
    ['a b\nc a', ':s/a/x/<CR>/b<CR>g&nx', [0, 0], ' x\nc a', [0, 0]],
    ['a\nb\na', ':sortu<CR>x', [0, 0], '\nb\na', [0, 0]],
    ['a\nb\na', ':sort!u<CR>x', [0, 0], '\na', [0, 0]],
    ['a\nb\na', ':sor<CR>x', [0, 0], '\na\nb', [0, 0]],
    ['a a\nA a\na a', ':s/a/x/<CR>:s2<CR>', [0, 0], 'x x\nA x\na a', [1, 0]],
    ['a a\nA a\na a', ':s/a/x/<CR>j:si<CR>', [0, 0], 'x a\nx a\na a', [1, 0]],
    ['a a\nA a\na a', ':s/a/x/<CR>j:&i<CR>', [0, 0], 'x a\nx a\na a', [1, 0]],
    ['a a\nA a\na a', ':s/a/x/<CR>j:& i<CR>', [0, 0], 'x a\nx a\na a', [1, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

it('un reemplazo que se duplica al repetirlo tiene un tope y avisa', () => {
  const v = run(`${'a'.repeat(40)}\nfin`, `:s/a/b~~/<CR>${'&'.repeat(30)}`, [0, 0]);
  expect(v.text.length).toBeLessThan(40_000);
  expect(v.message).toBe('Ese reemplazo ya quedó demasiado largo');
});

describe('la lista de saltos: <C-o> y <C-i> (como Vim)', () => {
  // Cada línea queda una vez, un salto borrado pasa a la primera línea borrada y el primer <C-o> anota dónde estaba.
  const cases: [string, string, Pos, string, Pos][] = [
    ['a\nb\nc\nd\ne', 'G<C-o>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'Ggg<C-o><C-o>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'Ggg<C-o><Tab>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', 'Ggg2<C-o>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'Ggg3<C-o>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', 'Ggg2<C-o>2<Tab>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', 'Ggg9<C-o>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', '<C-o>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', 'GggG<C-o><C-o><C-o>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'GggGkdd<C-o><C-o>x', [1, 0], 'a\n\nc\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'Gkdd<C-o>x', [3, 0], 'a\nb\nc\n', [3, 0]],
    ['a\nb\nc\nd\ne', 'Gggddj<C-o>x', [0, 0], 'b\nc\nd\n', [3, 0]],
    ['a\nb\nc\nd\ne', '3GGgg2ddG<C-o><C-o><C-o>x', [1, 0], '\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', 'Gd<C-o>x', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'Gv<C-o>d', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'GV<C-o>d', [1, 0], 'a\nb\nc\nd', [3, 0]],
    ['a\nb\nc\nd\ne', 'G<C-o>``x', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'G``<C-o>x', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'G``<C-o><C-o>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['foo foo foo\nfoo', '*n<C-o>x', [0, 0], 'foo oo foo\nfoo', [0, 4]],
    ['foo foo foo\nfoo', '*n<C-o><C-o>x', [0, 0], 'foo oo foo\nfoo', [0, 4]],
    ['foo foo foo\nfoo', '*nn<C-o>x', [0, 0], 'foo foo oo\nfoo', [0, 8]],
    ['foo foo foo\nfoo', '*nn<C-o><Tab>x', [0, 0], 'foo foo foo\noo', [1, 0]],
    ['foo foo foo\nfoo', 'G<C-o>j$', [0, 5], 'foo foo foo\nfoo', [1, 2]],
    ['foo foo foo\nfoo', 'GJ<C-o>x', [0, 5], 'foo fo foo\nfoo', [0, 5]],
    ['foo foo foo\nfoo', '$GggJ<C-o>x', [0, 5], 'foo foo foo oo', [0, 12]],
    ['a\nb\nc\nd\ne', 'Gddu<C-o>x', [1, 0], 'a\nb\nc\n\ne', [3, 0]],
    ['a\nb\nc\nd\ne', 'G<C-o>ggG<C-o>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', 'G<C-o>3G<C-o><C-o>x', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'G<C-o>3G<C-o><C-o><C-o>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', ':3<CR><C-o>x', [1, 0], '\nb\nc\nd\ne', [0, 0]],
    ['a\nb\nc\nd\ne', ':s/b/x/<CR>G<C-o>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'G:g/a/d<CR><C-o>x', [1, 0], 'b\nc\nd\n', [3, 0]],
    ['a\nb\nc\nd\ne', 'G}<C-o>x', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'm`G<C-o>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'm`jjm`<C-o>x', [1, 0], 'a\nb\nc\n\ne', [3, 0]],
    ['a b\nc d', ':s/z/y/<CR>Gi<C-o><C-o>x<Esc>', [0, 2], 'a xb\nc d', [0, 2]],
    ['a b\nc d', '/d<CR><C-o>x', [0, 2], 'a \nc d', [0, 1]],
    ['a b\nc d', '/zz<CR><C-o>x', [0, 2], ' b\nc d', [0, 0]],
    ['a b\nc d', '%<C-o>x', [0, 2], ' b\nc d', [0, 0]],
    ['a (b\nc) d', '%<C-o>x', [0, 2], 'a b\nc) d', [0, 2]],
    ['a\nb\nc\nd\ne', 'GggVjjd<C-o>x', [1, 0], 'd\n', [1, 0]],
    ['a\nb\nc\nd\ne', 'GggG:%s/$/z/<CR><C-o>x', [1, 0], 'az\nbz\ncz\ndz\nz', [4, 0]],
    ['a\nb\nc\nd\ne', '4GG:m0<CR><C-o>x', [1, 0], 'e\na\nb\nc\n', [4, 0]],
    ['a\nb\nc\nd\ne', '4GGggOz<Esc><C-o><C-o>x', [1, 0], 'z\na\nb\nc\n\ne', [4, 0]],
    ['a\nb\nc\nd\ne', 'Gv<C-o><Esc>x', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'Gkv<C-o>x', [1, 0], 'a\nb\nc\n\ne', [3, 0]],
    ['a\nb\nc\nd\ne', 'GggGv<C-o>x', [1, 0], 'a\nb\nc\nd\n', [4, 0]],
    ['a\nb\nc\nd\ne', 'GggG<C-o><C-o>v<Tab>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'Gd<C-o>dx', [1, 0], 'a\nb\nc\nd\ne', [4, 0]],
    ['a\nb\nc\nd\ne', 'GggG<C-o><C-o>d<Tab>x', [1, 0], 'a\n\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'ddjj<C-o>x', [0, 0], '\nc\nd\ne', [0, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('las marcas de lo último cambiado: `.`, `[` y `]`, y la lista de cambios g; y g, (como Vim)', () => {
  // Un `:s/^/+/` al principio deja un cambio anotado: sin él, `loop.py vim` trae el de haber puesto el texto.
  const cases: [string, string, Pos, string, Pos][] = [
    ['foo\n\nbar\n\nbaz', 'yw`]x', [0, 0], 'fo\n\nbar\n\nbaz', [0, 1]],
    ['foo bar\nbaz', 'yiwP`[iX<Esc>', [0, 5], 'foo Xbarbar\nbaz', [0, 4]],
    ['foo bar\nbaz', 'yiwP`]iX<Esc>', [0, 5], 'foo baXrbar\nbaz', [0, 6]],
    ['foo bar\nbaz', 'yyjp`[x', [0, 5], 'foo bar\nbaz\noo bar', [2, 0]],
    ['foo bar\nbaz', 'rx`]iX<Esc>', [0, 5], 'foo bXxr\nbaz', [0, 5]],
    ['foo bar\nbaz', 'J`[iX<Esc>', [0, 5], 'foo barX baz', [0, 7]],
    ['foo bar\nbaz', 'J`]iX<Esc>', [0, 5], 'foo bar baXz', [0, 10]],
    ['foo bar\nbaz', '~`]iX<Esc>', [0, 5], 'foo bXAr\nbaz', [0, 5]],
    ['foo bar\nbaz', 'dw`]iX<Esc>', [0, 1], 'fXbar\nbaz', [0, 1]],
    ['foo bar\nbaz', 'dd`]iX<Esc>', [0, 1], 'Xbaz', [0, 0]],
    ['foo bar\nbaz', '>j`]iX<Esc>', [0, 1], '    foo bar\n    baXz', [1, 6]],
    ['foo bar\nbaz', 'gUiw`]iX<Esc>', [0, 1], 'FOXO bar\nbaz', [0, 2]],
    ['foo bar\nbaz', 'ciwab<Esc>`[iX<Esc>', [0, 1], 'Xab bar\nbaz', [0, 0]],
    ['foo bar\nbaz', 'oabc<Esc>`[iX<Esc>', [0, 1], 'foo bar\nXabc\nbaz', [1, 0]],
    ['foo bar\nbaz', 'oabc<Esc>`]iX<Esc>', [0, 1], 'foo bar\nabXc\nbaz', [1, 2]],
    ['foo bar\nbaz', 'xu`]iX<Esc>', [0, 1], 'Xfoo bar\nbaz', [0, 0]],
    ['foo bar\nbaz', 'ddu`]iX<Esc>', [0, 1], 'Xfoo bar\nbaz', [0, 0]],
    ['foo bar\nbaz', 'xu`.iX<Esc>', [0, 1], 'Xfoo bar\nbaz', [0, 0]],
    ['foo bar\nbaz', 'xjx`.iX<Esc>', [0, 1], 'fo bar\nbXz', [1, 1]],
    ['foo bar\nbaz', 'yyp`.iX<Esc>', [0, 1], 'foo bar\nXfoo bar\nbaz', [1, 0]],
    ['foo bar\nbaz', 'yiwP`.iX<Esc>', [0, 1], 'Xfoofoo bar\nbaz', [0, 0]],
    ['foo bar\nbaz', 'dw`.iX<Esc>', [0, 4], 'fooX \nbaz', [0, 3]],
    ['foo bar\nbaz', 'J`.iX<Esc>', [0, 1], 'foo barX baz', [0, 7]],
    ['foo bar\nbaz', '>j`.iX<Esc>', [0, 1], 'X    foo bar\n    baz', [0, 0]],
    ['foo bar\nbaz', 'g~j`.iX<Esc>', [0, 1], 'XFOO BAR\nBAZ', [0, 0]],
    ['foo bar\nbaz', ':s/bar/X/<CR>`.iX<Esc>', [0, 1], 'Xfoo X\nbaz', [0, 0]],
    ['foo bar\nbaz', ':%s/a/X/<CR>`[iX<Esc>', [0, 1], 'Xfoo bXr\nbXz', [0, 0]],
    ['foo bar\nbaz', ':%s/a/X/<CR>`]iX<Esc>', [0, 1], 'foo bXr\nXbXz', [1, 0]],
    ['foo bar\nbaz', ':t.<CR>`[iX<Esc>', [0, 1], 'foo bar\nXfoo bar\nbaz', [1, 0]],
    ['foo bar\nbaz', ':m$<CR>`]iX<Esc>', [0, 1], 'baz\nXfoo bar', [1, 0]],
    ['foo bar\nbaz', 'vjd`[iX<Esc>', [0, 1], 'fXz', [0, 1]],
    ['foo bar\nbaz', 'vjy`]iX<Esc>', [0, 1], 'foo bar\nbXaz', [1, 1]],
    ['foo bar\nbaz', 'Vy`]iX<Esc>', [0, 1], 'foo baXr\nbaz', [0, 6]],
    ['a\nb\nc\nd', ':s/^/+/<CR>jo<Esc>gg`.x', [0, 0], '+a\nb\n\nc\nd', [2, 0]],
    ['a\nb\nc\nd', ':s/^/+/<CR>jO<Esc>gg`.x', [0, 0], '+a\n\nb\nc\nd', [1, 0]],
    ['a\nb\nc\nd', ':s/^/+/<CR>jo<Esc>gg`]x', [0, 0], '+a\nb\n\nc\nd', [2, 0]],
    ['abcd\nb\nc\nd', ':s/^/+/<CR><C-v>jld`]x', [0, 0], 'bcd\n\nc\nd', [1, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jld`.x', [0, 0], '+d\nbe\nc\nd', [0, 1]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlrZ`]x', [0, 0], '+ZZcd\nbZe\nc\nd', [1, 2]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlrZ`.x', [0, 0], '+Zcd\nbZZe\nc\nd', [0, 1]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlU`.x', [0, 0], 'ABcd\nbCDe\nc\nd', [0, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jl>`.x', [0, 0], '    abcd\nb    cde\nc\nd', [0, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlIZ<Esc>$`.x', [0, 0], '+Zabcd\nZcde\nc\nd', [1, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlIZ<Esc>$`[x', [0, 0], '+abcd\nbZcde\nc\nd', [0, 1]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlIZ<Esc>$`]x', [0, 0], '+Zabcd\nbZde\nc\nd', [1, 2]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlcZ<Esc>$`]x', [0, 0], '+Zd\nbZe\nc\nd', [0, 2]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlcZ<Esc>$`.x', [0, 0], '+Zcd\nZe\nc\nd', [1, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlygg0P$`]x', [0, 0], 'ab+abcd\ncbcde\nc\nd', [1, 1]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>l<C-v>jlygg0P$`.x', [0, 0], 'b+abcd\ncdbcde\nc\nd', [0, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>lvjrZ$`.x', [0, 0], '+ZZZ\nZZde\nc\nd', [0, 1]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>lvjrZ$`]x', [0, 0], '+ZZZZ\nZde\nc\nd', [1, 1]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>jcwZ<BS><Esc>$`.x', [0, 0], '+abcd\n\nc\nd', [1, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>ju$`]x', [0, 0], 'bcd\nbcde\nc\nd', [0, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>jddu$`]x', [0, 0], '+abcd\ncde\nc\nd', [1, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>jdju$`]x', [0, 0], '+abcd\nbcde\n\nd', [2, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>jdju$`.x', [0, 0], '+abcd\ncde\nc\nd', [1, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>jdju<C-r>$`]x', [0, 0], '+abcd\n', [1, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>j:g/./s/$/z/<CR>`[x', [0, 0], '+abcdz\nbcdez\ncz\nz', [3, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>j:g/./normal Az<CR>`[x', [0, 0], '+abcdz\nbcdez\ncz\nd', [3, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>j:3,4>  <CR>gg`[x', [0, 0], '+abcd\nbcde\n   c\n    d', [2, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>j:3,4><CR>gg`.x', [0, 0], '+abcd\nbcde\n   c\n    d', [2, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>j:3,4d<CR>gg`.x', [0, 0], 'abcd\nbcde', [0, 0]],
    ['abcd\nbcde\nc\nd', ':s/^/+/<CR>j:3,4y<CR>gg`]x', [0, 0], '+abcd\nbcde\nc\n', [3, 0]],
    ['foo bar\nbaz\nq', ':%s/^/+/<CR>xjxg;x', [0, 1], '+foo bar\n+baz\n', [2, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjxg;g;x', [0, 1], '+foo bar\nz\n', [1, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjx2g;x', [0, 1], '+foo bar\nz\n', [1, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjxg;g;g;g,x', [0, 1], '+foo bar\nz\n', [1, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjxg;g;9g,x', [0, 1], '+foo bar\naz\n', [2, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjxg,x', [0, 1], '+foo bar\naz\n', [2, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjddg;g;x', [0, 1], '+foo bar\nz', [1, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxGOn<Esc>ggg;xg;x', [0, 1], '+foo bar\naz\n\nq', [2, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjxgg\'.x', [0, 1], '+foo bar\naz\n', [2, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxjxggd\'.', [0, 1], '', [0, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>yiwP`[v`]d', [0, 1], '+foo bar\nbaz\nq', [0, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>jxkddggg;x', [0, 1], 'z\nq', [0, 0]],
    ['foo bar\nbaz\nq', ':s/^/+/<CR>j:\'[,\']s/a/X/<CR>', [0, 1], '+foo bXr\nbaz\nq', [0, 0]],
    ['foo bar\nbaz\nq', ':%s/^/+/<CR>gg:\'[,\']d<CR>', [0, 1], '', [0, 0]],
    ['foo bar\nbaz\nq', 'yj:\'[,\']m$<CR>', [0, 1], 'q\nfoo bar\nbaz', [2, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

it('la marca `.` después de escribir una palabra queda en su última letra, como dice `:help `.``', () => {
  const v = run('uno\ndos', 'Aabc<Esc>j`.', [0, 0]);
  expect(v.cursor).toEqual([0, 5]);
});

it('sin cambios todavía, g; avisa y no se mueve', () => {
  const v = run('uno\ndos', 'g;', [1, 1]);
  expect([v.cursor, v.message]).toEqual([[1, 1], 'Todavía no hay cambios']);
});

describe('las marcas de lo último cambiado tras `p` en visual y `<<` sin sangría (como Vim)', () => {
  // Lo que encontró la revisión: `p` en visual dejaba las marcas en lo borrado.
  const cases: [string, string, Pos, string, Pos][] = [
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyjvp`]x', [0, 1], '+abc def\n\n+abc de\nhi jkl\nmno pqr\nstu', [2, 6]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyjvp`[x', [0, 1], '+abc def\n\nabc def\nhi jkl\nmno pqr\nstu', [2, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyjvp`.x', [0, 1], '+abc def\n\nabc def\nhi jkl\nmno pqr\nstu', [2, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyjvp:\'[,\']s/$/E/<CR>', [0, 1], '+abc def\n\n+abc defE\nhi jkl\nmno pqr\nstu', [2, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yiwjVp`]x', [0, 1], '+abc def\n\nmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yiwjVp`.x', [0, 1], '+abc def\n\nmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yiwjviwp`]x', [0, 1], '+abc def\n jkl\nmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yiwjviwp`.x', [0, 1], '+abc def\n jkl\nmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yiwj<C-v>jp`]x', [0, 1], '+abc def\nhi jkl\n+no pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyj<C-v>jp`]x', [0, 1], '+abc def\nhi jkl\nno pqr\n+abc de\nstu', [3, 6]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyj<C-v>jP`[x', [0, 1], '+abc def\nabc def\nhi jkl\nno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR><C-v>jlyjVp`]x', [0, 1], '+abc def\n+a\ng\nmno pqr\nstu', [2, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR><C-v>jlyj<C-v>lp`]x', [0, 1], '+abc def\n+ai jkl\ngmno pqr\nstu', [2, 1]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR><C-v>jlyj<C-v>lp`.x', [0, 1], '+abc def\nai jkl\nghmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>j<<gg`.x', [0, 1], '+abc def\nhi jkl\nmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>j<<ggg;x', [0, 1], '+abc def\nhi jkl\nmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>jv`]p`]x', [0, 1], 'i jkl\nmno pqr\nstu', [0, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyjVp`]x', [0, 1], '+abc def\n+abc de\nmno pqr\nstu', [1, 6]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>yyjVp`.x', [0, 1], '+abc def\nabc def\nmno pqr\nstu', [1, 0]],
    ['abc def\nghi jkl\nmno pqr\nstu', ':s/^/+/<CR>jVyvp`[x', [0, 1], '+abc def\n\nhi jkl\nhi jkl\nmno pqr\nstu', [2, 0]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('la columna que se ve, con tabs y emojis (#207)', () => {
  it('j, k, ↑, ↓ y `.` de una selección buscan la columna de la pantalla, como Vim', () => {
    // Lo esperado salió de `loop.py vim` con el mismo texto, las mismas teclas y el mismo cursor.
    const casos: [string, string, Pos, string, Pos][] = [
      ['\tif x {\n\t\ty := 1\nabcdefghijklmnopqrst', 'jjx', [0, 0], '\tif x {\n\t\ty := 1\nabcdefgijklmnopqrst', [2, 7]],
      ['\tif x {\n\t\ty := 1\nabcdefghijklmnopqrst', 'jx', [0, 2], '\tif x {\n\ty := 1\nabcdefghijklmnopqrst', [1, 1]],
      ['\tif x {\n\t\ty := 1\nabcdefghijklmnopqrst', 'kx', [2, 17], '\tif x {\n\t\ty:= 1\nabcdefghijklmnopqrst', [1, 3]],
      ['\tif x {\n\t\ty := 1\nabcdefghijklmnopqrst', 'kkx', [2, 3], 'if x {\n\t\ty := 1\nabcdefghijklmnopqrst', [0, 0]],
      ['a👋b👋c\nabcdefgh', 'jx', [0, 4], 'a👋b👋c\nabcdfgh', [1, 4]],
      ['日本語 abc\nabcdefghij', 'jx', [0, 2], '日本語 abc\nabcdfghij', [1, 4]],
      ['abcdefghij\n⭐a⭐b', 'jx', [0, 4], 'abcdefghij\n⭐ab', [1, 2]],
      ['abcdefghij\nab\nabcdefghij', 'i<Down><Down>X<Esc>', [0, 6], 'abcdefghij\nab\nabcdefXghij', [2, 6]],
      ['abcdefghij\nab\nabcdefghij', 'A<Down><Down>X<Esc>', [0, 0], 'abcdefghij\nab\nabcdefghijX', [2, 10]],
      ['abcdefghij\nab\nabcdefghij', 'a<Down>X<Down>Y<Esc>', [0, 6], 'abcdefghij\nabX\nabcYdefghij', [2, 3]],
      ['\tuno\nabcdefghijkl', 'a<Down>X<Esc>', [0, 0], '\tuno\nabcdefghXijkl', [1, 8]],
      ['    foo\n    bar', 'o<Up>X<Esc>', [0, 0], '    Xfoo\n\n    bar', [0, 4]],
      ['    foo\n\nabcdefgh', 'o<Down><Down>X<Esc>', [0, 0], '    foo\n\n\nabcdXefgh', [3, 4]],
      ['if x {\nx\tgo()', 'i<C-o>kZ<Esc>', [1, 1], 'iZf x {\nx\tgo()', [0, 1]],
      ['a\tb\tcd\n\tx yz\nabcdefghijklmnopqrst', 'vkojd', [1, 3], 'a\tblmnopqrst', [0, 3]],
      ['a\tb\tcd\n\tx yz\nabcdefghijklmnopqrst', 'voj<Esc>', [0, 3], 'a\tb\tcd\n\tx yz\nabcdefghijklmnopqrst', [1, 4]],
      ['日本語 abc\nabcdefghij', 'vlld.', [0, 0], 'abcdefghij', [0, 0]],
      ['a\tb\tcd\n\tx yz\nabcdefghijklmnopqrst\nabcdefghijkl', 'vjdj.', [0, 2], 'a\t yz\nabcdefghjkl', [1, 8]],
      ['abcdefghij\nab\n\nabcdefghij', 'kvllokkx', [3, 3], 'abcdefghij', [0, 0]],
      ['\tuno\nabcdefghijkl\nabcdefghijkl', 'u', [1, 9], '\tuno\nabcdefghijkl\nabcdefghijkl', [1, 9]],
      ['\tuno\nabcdefghijkl\nabcdefghijkl', 'kujx', [1, 9], '\tuno\nabcdefghikl\nabcdefghijkl', [1, 9]],
      // Un `<C-o>` o una flecha que no se mueve no olvidan la columna de ↑ y ↓.
      ['\tif x {\n\t\ty := 1\nabcdefghijklmnopqrst', 'a<C-o>k<Down>X<Esc>', [2, 5], '\tif x {\n\t\ty := 1\nabcdefXghijklmnopqrst', [2, 6]],
      ['\tif x {\n\t\ty := 1\nabcdefghijklmnopqrst', 'a<C-o>k<C-o>jX<Esc>', [2, 5], '\tif x {\n\t\ty := 1\nabcdefXghijklmnopqrst', [2, 6]],
      ['abcdefghij\nab\nabcdefghij', 'i<C-o>j<Down>X<Esc>', [0, 6], 'abcdefghij\nab\nabcdefXghij', [2, 6]],
      ['abcdefghij\nab\nabcdefghij', 'a<Down><Right><Down>X<Esc>', [0, 6], 'abcdefghij\nab\nabcdefgXhij', [2, 7]],
      ['abcdefghij\nab\nabcdefghij', 'a<Down><Left><Down>X<Esc>', [0, 6], 'abcdefghij\nab\naXbcdefghij', [2, 1]],
      ['abcdefghij\nab\nabcdefghij', 'i<C-o>$<Down>X<Down>Y<Esc>', [0, 3], 'abcdefghij\nabX\nabcYdefghij', [2, 3]],
      ['🖥🖥abcdef\nabcdefghijklmno', 'jx', [0, 5], '🖥🖥abcdef\nabcdeghijklmno', [1, 5]],
      ['𠮷𠮷abc\nabcdefghijklmno', 'jx', [0, 5], '𠮷𠮷abc\nabcdeghijklmno', [1, 5]],
      ['𝒳𝒳abc\nabcdefghijklmno', 'jx', [0, 5], '𝒳𝒳abc\nabcefghijklmno', [1, 3]],
      ['🗑a🛠b🏍c\nabcdefghijklmno', 'jx', [0, 8], '🗑a🛠b🏍c\nabcdefghjklmno', [1, 8]],
      ['ⓐ⚠a✔b→c\nabcdefghijklmno', 'jx', [0, 6], 'ⓐ⚠a✔b→c\nabcdefhijklmno', [1, 6]],
    ];
    for (const [texto, teclas, cursor, esperado, fin] of casos) {
      const v = run(texto, teclas, cursor);
      expect([texto, teclas, v.text, v.cursor]).toEqual([texto, teclas, esperado, fin]);
    }
  });
});

describe('deshacer, rehacer y repetir', () => {
  it('una flecha en insertar corta el deshacer y lo que repite `.`, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    // Vim cierra el paso en la flecha (`start_arrow`) y abre otro al volver a escribir (`stop_arrow`): `u` deshace por
    // partes, `.` repite solo lo escrito después de la flecha (como `1i…`) y la cuenta no se repite.
    const cases: [string, string, Pos, string, Pos, string][] = [
      ['ab\ncd', 'xia<Left>b<Esc>u', [0, 0], 'ab\ncd', [0, 0], 'normal'],
      ['ab\ncd', 'xia<Left>b<Esc>uu', [0, 0], 'b\ncd', [0, 0], 'normal'],
      ['ab\ncd', 'xiab<Left><Left><Del><Del><Esc>u', [0, 0], 'abb\ncd', [0, 0], 'normal'],
      ['ab\ncd', 'xAa<Left><Del><Esc>u', [0, 0], 'ba\ncd', [0, 1], 'normal'],
      ['ab\ncd', 'xia<Down><Up><Del><Esc>u', [0, 0], 'ab\ncd', [0, 1], 'normal'],
      ['ab\ncd', 'xcla<Left>z<Esc>u', [0, 0], 'a\ncd', [0, 0], 'normal'],
      ['ab\ncd', 'xcla<Left>z<Esc>uu', [0, 0], 'b\ncd', [0, 0], 'normal'],
      ['ab\ncd', 'xoq<Up>z<Esc>u', [0, 0], 'b\nq\ncd', [0, 0], 'normal'],
      ['ab\ncd', 'xoq<Up>z<Esc>uu', [0, 0], 'b\ncd', [0, 0], 'normal'],
      // `.` repite lo de después de la flecha, en el cursor y una vez.
      ['ab\ncd', 'xia<Left>b<Esc>.', [0, 0], 'bbab\ncd', [0, 0], 'normal'],
      ['abc', 'clz<Right>q<Esc>.', [0, 0], 'zbqqc', [0, 2], 'normal'],
      ['abc', 'oz<Up>q<Esc>.', [0, 0], 'aqqbc\nz', [0, 1], 'normal'],
      ['abc', 'Az<Left>q<Esc>$.', [0, 0], 'abcqqz', [0, 4], 'normal'],
      ['abc', '3iz<Left>q<Esc>.', [0, 0], 'qqzabc', [0, 0], 'normal'],
      // Con una flecha la cuenta no se repite; sin escribir después, `.` repite el comando entero, con su cuenta.
      ['abc', '3iz<Left>q<Esc>', [0, 0], 'qzabc', [0, 0], 'normal'],
      ['abc', '3iz<Left><Esc>', [0, 0], 'zabc', [0, 0], 'normal'],
      ['abc', '2oz<Up><Esc>', [0, 0], 'abc\nz', [0, 0], 'normal'],
      ['abc', '3iz<Left><Esc>.', [0, 0], 'zzzzabc', [0, 2], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('una inserción que escribe y borra deja su paso de deshacer aunque el texto quede igual, como Vim', () => {
    // Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): [texto, teclas, cursor de partida, texto, cursor, modo].
    // Vim guarda el deshacer con el primer carácter que cambia (`u_save` en `ins_char`), no al salir.
    const cases: [string, string, Pos, string, Pos, string][] = [
      ['ab\n', 'xGia<BS><Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGib<BS><Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGia<BS>b<BS><Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGia<C-w><Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGia<C-u><Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGi<C-r>"<BS><Esc>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['a b\nc', 'xjGazq<C-w><Esc>u', [0, 0], ' b\nc', [1, 0], 'normal'],
      // El segundo `u` deshace lo de antes; `<C-r>` rehace el paso vacío y `.` repite la inserción, con su paso.
      ['ab\n', 'xGia<BS><Esc>uu', [0, 0], 'ab\n', [0, 0], 'normal'],
      ['ab\n', 'xGia<BS><Esc>u<C-r>u', [0, 0], 'b\n', [1, 0], 'normal'],
      ['ab\n', 'xGia<BS><Esc>.u', [0, 0], 'b\n', [1, 0], 'normal'],
      // Con una flecha de por medio, lo de antes de la flecha es su propio paso.
      ['ab\ncd', 'xia<Left><Del><Esc>u', [0, 0], 'ab\ncd', [0, 0], 'normal'],
    ];
    for (const [text, keys, from, want, cursor, mode] of cases) {
      const v = run(text, keys, from);
      expect([v.text, v.cursor, v.mode], `${JSON.stringify(text)} ${keys}`).toEqual([want, cursor, mode]);
    }
  });

  it('u y Ctrl-r', () => {
    const v = run('uno dos tres', 'dwdw');
    expect(v.text).toBe('tres');
    v.type('u');
    expect(v.text).toBe('dos tres');
    v.type('u');
    expect(v.text).toBe('uno dos tres');
    v.type('u');
    expect(v.message).toMatch(/más antiguo/);
    v.type('<C-r>');
    expect(v.text).toBe('dos tres');
  });

  it('una sesión de inserción se deshace de una vez', () => {
    const v = run('a', 'ob<CR>c<Esc>');
    expect(v.text).toBe('a\nb\nc');
    v.type('u');
    expect(v.text).toBe('a');
  });

  it('los movimientos y las copias no ensucian el historial', () => {
    const v = run('uno dos', 'xwyyu');
    expect(v.text).toBe('uno dos');
  });

  it('. repite el último cambio, también con inserción', () => {
    expect(run('a b c d', 'x..').text).toBe(' c d');
    expect(run('uno dos tres', 'dw.').text).toBe('tres');
    expect(run('a\nb\nc', 'A;<Esc>j.j.').text).toBe('a;\nb;\nc;');
    expect(run('foo foo foo', 'cwbar<Esc>w.w.').text).toBe('bar bar bar');
    expect(run('a b c d e f', '2x.').text).toBe('c d e f');
    expect(run('abcdef', 'x3.').text).toBe('ef');
  });

  it('. no repite movimientos ni copias', () => {
    expect(run('uno dos tres', 'xwyw.').text).toBe('no os tres');
  });
});

describe('rehacer con <C-r>', () => {
  it('deja el cursor donde empezaba el cambio rehecho, como Vim (#194)', () => {
    // Comparado con Vim 9.1 (`loop.py vim`): el cursor que guardó el paso de deshacer, si cae en lo que cambió o justo
    // encima; si no, el primer carácter que no es blanco de la primera línea que cambió.
    const cases: [string, string, string, [number, number]][] = [
      ['hola mundo', 'iab<Esc>u<C-r>', 'abhola mundo', [0, 0]],
      ['hola mundo', 'iabcdef<Esc>u<C-r>', 'abcdefhola mundo', [0, 0]],
      ['hola mundo', 'cwabcdef<Esc>u<C-r>', 'abcdef mundo', [0, 0]],
      ['hola', 'Rab<Esc>u<C-r>', 'abla', [0, 0]],
      ['hola mundo', 'wiab<Esc>u<C-r>', 'hola abmundo', [0, 5]],
      ['uno dos', '3iab<Esc>u<C-r>', 'abababuno dos', [0, 0]],
      // `u` deja el cursor en la última columna de la línea corta; `<C-r>`, donde empezó lo escrito.
      ['hola mundo', 'Aab<Esc>u<C-r>', 'hola mundoab', [0, 10]],
      ['uno dos tres', '$iab<Esc>0u<C-r>', 'uno dos treabs', [0, 11]],
      ['uno dos tres', 'w~u<C-r>', 'uno Dos tres', [0, 4]],
      // Con dos pasos deshechos, cada `<C-r>` vuelve a donde empezó el suyo.
      ['uno dos tres', 'wllxbxuu<C-r>', 'uno do tres', [0, 6]],
      ['uno dos tres', 'wllxbxuu<C-r><C-r>', 'uno o tres', [0, 4]],
      // Varias líneas: la línea de arriba de lo que cambió también cuenta (`o`, `p`).
      ['uno\ndos\ntres', 'jlonuevo<Esc>u<C-r>', 'uno\ndos\nnuevo\ntres', [1, 1]],
      ['uno\ndos\ntres', 'jlOnuevo<Esc>u<C-r>', 'uno\nnuevo\ndos\ntres', [1, 1]],
      ['uno\ndos\ntres', 'jlAx<CR>y<Esc>u<C-r>', 'uno\ndosx\ny\ntres', [1, 3]],
      ['uno\ndos\ntres', 'jlix<CR>y<Esc>u<C-r>', 'uno\ndx\nyos\ntres', [1, 1]],
      ['uno\ndos\ntres', 'jlJu<C-r>', 'uno\ndos tres', [1, 1]],
      ['uno\ndos\ntres', 'yyjlpu<C-r>', 'uno\ndos\nuno\ntres', [1, 1]],
      ['uno\ndos\ntres', 'jlix<Esc>Gu<C-r>', 'uno\ndxos\ntres', [1, 1]],
      // Lo rehecho borra las últimas líneas: el primer carácter que no es blanco de la última que queda.
      ['uno\ndos\ntres', 'jlVjdu<C-r>', 'uno', [0, 0]],
      ['uno\n  dos\ntres\ncuatro', ':3,4d<CR>u<C-r>', 'uno\n  dos', [1, 2]],
      ['uno\ndos\ntres\ncuatro', 'jlddjddggu<C-r>', 'uno\ntres', [1, 0]],
      // Un paso que no cambió ninguna línea vuelve igual al cursor que guardó, aunque el cursor se haya movido.
      ['a\n\nb', 'jcc<Esc>uk<C-r>', 'a\n\nb', [1, 0]],
      ['a\n\nb', 'jcc<Esc>uG<C-r>', 'a\n\nb', [1, 0]],
      ['uno\ndos\ntres', 'jAx<BS><Esc>uk<C-r>', 'uno\ndos\ntres', [1, 2]],
    ];
    for (const [text, keys, after, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(after);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it('un `u` después de rehacer deja el cursor donde lo dejaba el primero', () => {
    // Una guarda: ya pasaba antes del cambio, y cuida que devolver el paso a la pila no mueva el cursor de `u`.
    expect(run('hola mundo', 'Aab<Esc>u<C-r>u').cursor).toEqual([0, 9]);
    expect(run('uno\ndos\ntres', 'jlonuevo<Esc>u<C-r>u').cursor).toEqual([1, 1]);
  });

  it('los comandos de la línea guardan el cursor de Vim: el de su primer cambio', () => {
    // `:d` lo pone en la primera línea del rango; `:s`, en la columna 0 de la primera que cambia; `:normal`, donde
    // empezó lo que escribió (comparado con Vim 9.1).
    const cases: [string, [number, number]][] = [
      [':2d<CR>u', [1, 2]],
      [':2d<CR>u<C-r>', [1, 2]],
      [':3,4d<CR>u', [2, 0]],
      ['jl:s/o/0/<CR>u', [1, 0]],
      ['jl:s/o/0/<CR>u<C-r>', [1, 0]],
      ['jl:%s/o/0/<CR>u', [0, 0]],
      ['jl:%s/r/R/<CR>u', [2, 0]],
      ['jl:%s/r/R/<CR>u<C-r>', [2, 0]],
      ['jl:2,3s/^/# /<CR>u<C-r>', [1, 0]],
      [':2norm Ax<CR>u', [1, 4]],
      [':2norm Ax<CR>u<C-r>', [1, 5]],
    ];
    for (const [keys, cursor] of cases) expect(run('uno\n  dos\ntres\ncuatro', keys).cursor, keys).toEqual(cursor);
  });
});

describe('deshacer un operador', () => {
  it('deja el cursor donde empezaba lo que tomó, como Vim', () => {
    // Comparado con Vim 9.1: lo primero entre el cursor y donde lo dejó el movimiento (`oap->start`).
    const cases: [string, string, [number, number]][] = [
      ['uno dos tres', 'wlldbu', [0, 4]],
      ['uno dos tres', 'wlldiwu', [0, 4]],
      ['uno dos tres', '$d?dos<CR>u', [0, 4]],
      ['uno dos tres', 'wlld/tres<CR>u', [0, 6]],
      ['uno dos', 'wlld0u', [0, 0]],
      ['f(a(b)c)', 'fbda(u', [0, 3]],
      ['f(a(b)c)', 'fbd2a(u', [0, 1]],
      ['uno dos tres', 'wllcawX<Esc>u', [0, 4]],
      ['uno dos tres', 'wllgUawu', [0, 4]],
      ['uno dos tres', 'wll>awu', [0, 4]],
      // Por líneas: hacia arriba, donde quedó el movimiento; `dd` y `>>`, en la columna de antes si estaba antes del
      // texto (si no, en el primer carácter que no es blanco).
      ['uno\ndos\ntres', 'jlldku', [0, 2]],
      ['  a\n  b\n  c', 'jjlld2ku', [0, 2]],
      ['a\nb\nc', 'jjdggu', [0, 0]],
      ['uno\ndos\ntres', 'jjld{u', [0, 0]],
      ['uno\ndos\ntres', 'jllddu', [1, 0]],
      ['  a\n  b', 'jddu', [1, 0]],
      ['  a\n  b', 'j>>u', [1, 0]],
      // `S` es `cc`.
      ['  foo bar', '$SX<Esc>u', [0, 2]],
      ['foo bar', '$SX<Esc>u', [0, 0]],
    ];
    for (const [text, keys, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(text);
      expect(v.cursor, keys).toEqual(cursor);
    }
    // Rehacer y repetir siguen igual.
    expect(run('uno dos tres', 'wlldbu<C-r>').cursor).toEqual([0, 4]);
    expect(run('uno dos tres', 'wlldbu.').text).toBe('dos tres');
  });
});

describe('la cuenta en visual', () => {
  it('con > y <, cuántas veces correr las líneas; `.` repite las mismas', () => {
    // Comparado con Vim 9.1. Con `d`, `y`, `J` o `~`, la cuenta no cambia nada.
    const cases: [string, string, string, [number, number]][] = [
      ['a\nb\nc', 'V3>', '            a\nb\nc', [0, 12]],
      ['a\nb\nc', 'Vj2>', '        a\n        b\nc', [0, 8]],
      ['a\nb\nc', 'jVk2>', '        a\n        b\nc', [0, 8]],
      ['        a\n        b\nc', 'Vj2<', 'a\nb\nc', [0, 0]],
      ['a\nb\nc', 'v2>', '        a\nb\nc', [0, 8]],
      ['  a\nb', 'V2>', '          a\nb', [0, 10]],
      ['a\n\nb', 'Vjj2>', '        a\n\n        b', [0, 8]],
      ['a\nb\nc', 'V2"a>', '        a\nb\nc', [0, 8]],
      // La cuenta también puede ir después del registro, y dos cuentas se multiplican.
      ['a\nb\nc\nd', 'Vj"a3>', '            a\n            b\nc\nd', [0, 12]],
      ['a\nb\nc\nd', 'Vj2"a2>', '                a\n                b\nc\nd', [0, 16]],
      ['a\nb\nc\nd', 'V"a2jd', 'd', [0, 0]],
      ['a\nb\nc', 'V3>.', '                        a\nb\nc', [0, 24]],
      ['a\nb\nc\nd', 'Vj2>j.', '        a\n                b\n        c\nd', [1, 16]],
      ['a\nb\nc', 'V2>3.', '                a\nb\nc', [0, 16]],
      ['            a\nb', 'V2<.', 'a\nb', [0, 0]],
      ['a\nb\nc', 'Vj2>u', 'a\nb\nc', [0, 0]],
      ['a\nb\nc\nd', 'V2d', 'b\nc\nd', [0, 0]],
      ['a b c', 'v2~', 'A b c', [0, 0]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });
});

describe('modo visual', () => {
  it('v con movimiento y d, y, c', () => {
    expect(run('uno dos tres', 'vwd').text).toBe('os tres');
    expect(run('uno dos tres', 'veyP').text).toBe('unouno dos tres');
    expect(run('uno dos tres', 'wvecX<Esc>').text).toBe('uno X tres');
  });

  it('V trabaja por líneas', () => {
    expect(run('a\nb\nc', 'Vjd').text).toBe('c');
    expect(run('a\nb\nc', 'Vj>').text).toBe('    a\n    b\nc');
    expect(run('a\nb\nc', 'VjJ').text).toBe('a b\nc');
    expect(run('a\nb\nc', 'VjU').text).toBe('A\nB\nc');
  });

  it('objetos de texto en visual, o y r', () => {
    expect(run('f(uno, dos)', 'vi(d', [0, 3]).text).toBe('f()');
    expect(run('uno dos', 'viwohd', [0, 5]).text).toBe('uno');
    expect(run('abc', 'v$r-').text).toBe('---');
  });

  it('p en visual reemplaza la selección', () => {
    expect(run('uno dos', 'yiwwviwp').text).toBe('uno uno');
  });

  // Lo que esperan estos casos salió de Vim 9.1 (`:h visual-repeat`): el operador se repite sobre la misma cantidad de
  // texto, desde el cursor.
  it('. repite un operador visual sobre la misma cantidad de texto', () => {
    const cases: [string, string, string, Pos][] = [
      // Por líneas: las mismas líneas; si no alcanzan, hasta el final. La cuenta del `.` no cambia nada.
      ['a\nb\nc\nd\ne', 'Vjd.', 'e', [0, 0]],
      ['a\nb\nc\nd\ne', 'Vjdj.', 'c', [0, 0]],
      ['a\nb\nc', 'jVjdk.', '', [0, 0]],
      ['a\nb\nc\nd\ne\nf\ng', 'Vjd3.', 'e\nf\ng', [0, 0]],
      ['a\nb\nc', 'V>.', '        a\nb\nc', [0, 8]],
      ['a\nb\nc', 'Vj>j.', '    a\n        b\n    c', [1, 8]],
      ['a\nb\nc\nd\ne\nf', 'VjJj.', 'a b\nc d\ne\nf', [1, 1]],
      // En una línea: los mismos caracteres, hasta el final de la línea.
      ['abcdefgh', 'vld.', 'efgh', [0, 0]],
      ['abcdefgh', 'vlldl.', 'dh', [0, 1]],
      ['abcdefgh', 'vlld$.', 'defg', [0, 3]],
      ['abcdefgh ab', 'vlll~w.', 'ABCDefgh AB', [0, 9]],
      ['abc abc abc', 'vlgUw.', 'ABc ABc abc', [0, 4]],
      ['abcdef abcdef', 'vlrxw.', 'xxcdef xxcdef', [0, 7]],
      ['abc\nabc', 'vlrx..j.', 'xxc\nxxc', [1, 0]],
      // c repite también lo que se escribió.
      ['one two three four', 'vecX<Esc>w.', 'X X three four', [0, 2]],
      ['one two three', 'vecXY<Esc>w...', 'XY XXXYee', [0, 6]],
      ['abcdef abcdef abcdef', 'vlsZ<Esc>w.w.', 'Zcdef Zcdef Zcdef', [0, 12]],
      // X, D, C y R toman líneas enteras también al repetirse.
      ['a\nb\nc\nd\ne', 'vjXj.', 'c', [0, 0]],
      ['a\nb\nc\nd\ne', 'vjCX<Esc>j.', 'X\nX\ne', [1, 0]],
      ['        a\n        b\n        c', 'Vj<j.', '    a\nb\n    c', [1, 0]],
      // En varias líneas: las mismas líneas, y en la última, la misma columna.
      ['abc def\nghi jkl\nmno pqr\nstu vwx', 'lvjd.', 'ao pqr\nstu vwx', [0, 1]],
      ['abc def\nghi jkl\nmno pqr\nstu vwx', 'lvjdj.', 'ai jkl\nmu vwx', [1, 1]],
      ['one two\nthree four\nfive six\nseven', 'wvjcX<Esc>j0.', 'one X four\nX', [1, 0]],
      // p en visual: el . repite solo el borrado, como en Vim: al registro sin nombre después de p, al agujero negro
      // después de P.
      ['a\nb\nc\nd', 'yyjVp.', 'a\nc\nd', [1, 0]],
      ['foo bar baz qux', '"ayiwwviw"apw.$"ap', 'foo foo  quxfoo', [0, 14]],
      ['a\nb\nc\nd', 'yyjVPj.p', 'a\na\nd\na', [3, 0]],
      // Repetir no cambia las marcas '< y '>: siguen en la última selección hecha a mano.
      ['a1\nb2\nc3\nd4\ne5\nf6', "Vj~jj.:'<,'>s/^/X/<CR>", 'XA1\nXB2\nC3\nD4\ne5\nf6', [1, 0]],
      // y no es un cambio: el . no tiene qué repetir.
      ['abc\nabc\nabc', 'vlyj.', 'abc\nabc\nabc', [1, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor], keys).toEqual([keys, want, cursor]);
    }
  });

  // Por caracteres, el principio de la selección. Por líneas, donde quedó el cursor si quedó en una línea de arriba
  // del ancla, y si no, el principio de la primera línea. Después de un ., donde se apretó.
  it('deshacer un operador visual deja el cursor donde lo deja Vim, y ahí repite el .', () => {
    const cases: [string, string, string, Pos][] = [
      ['abc def\nghi jkl', 'jwVkdu', 'abc def\nghi jkl', [0, 4]],
      ['abc def\nghi jkl', 'jVkwdu', 'abc def\nghi jkl', [0, 4]],
      ['abc def\nghi jkl', 'wVjdu', 'abc def\nghi jkl', [0, 0]],
      ['abc def ghi', 'wllVhhdu', 'abc def ghi', [0, 0]],
      ['abc def\nghi jkl', 'jwVk>u', 'abc def\nghi jkl', [0, 4]],
      ['abc def\nghi jkl', 'jwVkJu', 'abc def\nghi jkl', [0, 4]],
      ['abc def\nghi jkl', 'jwVkrxu', 'abc def\nghi jkl', [0, 4]],
      ['abc def\nghi jkl', 'jwVk~u', 'abc def\nghi jkl', [0, 4]],
      ['abc def\nghi jkl', 'jwvkdu', 'abc def\nghi jkl', [0, 4]],
      ['one\ntwo\nthree\nfour', 'Vj>j.u', '    one\n    two\nthree\nfour', [1, 4]],
      ['ab\ncd\nef\ngh', 'jjVkdu', 'ab\ncd\nef\ngh', [1, 0]],
      ['  ab\n  cd\nef', 'lljVdu', '  ab\n  cd\nef', [1, 0]],
      ['abc def ghi', 'wllvhhdu', 'abc def ghi', [0, 4]],
      ['abc\ndef\nghi', 'jlvjdu', 'abc\ndef\nghi', [1, 1]],
      ['abc def', 'wvllrxu', 'abc def', [0, 4]],
      ['a\nb\nc', 'jVj>u', 'a\nb\nc', [1, 0]],
      ['a\nb\nc\nd', 'Vjjdu.', 'd', [0, 0]],
      ['abc def\nabc def', 'vlcX<Esc>ju.', 'Xc def\nabc def', [0, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor], keys).toEqual([keys, want, cursor]);
    }
  });

  it(': en visual abre la línea de comandos con el rango', () => {
    const v = run('a\na\na', 'jVj:');
    expect(v.mode).toBe('cmdline');
    expect(v.cmdline).toBe(":'<,'>");
    v.type('s/a/b/<CR>');
    expect(v.text).toBe('a\nb\nb');
  });
});

describe('la selección visual hasta el salto de línea', () => {
  // Lo esperado sale de `vim -Nu NONE -i NONE -n` (9.1) con las mismas teclas, por `feedkeys`: con 'selection'
  // inclusive, el cursor visual puede quedar sobre el salto de línea (con `$`, con `l` o siguiendo la columna deseada),
  // y la selección lo incluye.
  it('incluye el salto de línea como Vim', () => {
    const cases: [string, string, string, Pos, Pos?][] = [
      ['abc\ndef', 'v$d', 'def', [0, 0]],
      ['abc\ndef\nghi', 'v$jd', 'aghi', [0, 1], [0, 1]],
      ['abc\ndef', 'v$hd', '\ndef', [0, 0]],
      ['abc\ndef', '$v$d', 'abdef', [0, 2]],
      ['abc\n\ndef', 'jvd', 'abc\ndef', [1, 0]],
      ['abc\ndef', 'vlllld', 'def', [0, 0]],
      ['abcd\nde\nxyz', 'vllljd', 'xyz', [0, 0]],
      ['abc\ndef', 'v$y$p', 'abcabc\n\ndef', [0, 3]],
      ['abc\ndef', 'v$c<Esc>', 'adef', [0, 0], [0, 1]],
      ['abc\ndef', 'v$rX', 'XXX\ndef', [0, 0]],
      // En la última línea no hay salto que tomar.
      ['abc\ndef', 'jv$d', 'abc\n', [1, 0]],
      // `.` repite hasta el salto si la columna deseada era el final, y si no, la misma cantidad de caracteres.
      ['abc\ndef\nghi', 'v$d.', 'ghi', [0, 0]],
      ['abc\ndef\nghi', '$vhd.', 'def\nghi', [0, 0], [0, 1]],
      ['hey\nx(c,\n  foo(a)x\n(c,\nabc\ndef', 'vk$d.', 'hey\nx(c,abc\ndef', [1, 4], [2, 1]],
      // `vi(` por caracteres en varias líneas llega al salto, como `di(`.
      ['x(a\n  b\n  ) x', 'lvi(d', 'x(  ) x', [0, 2]],
      ['f(a,\n  b\n) z', 'f(lvi(d', 'f() z', [0, 2]],
      // Con una selección, el par se busca desde su extremo de arriba, sin contar lo que está ahí.
      ['  b)foo(a)foo(a)\n  {', '$v$ki(~', '  b)foo(a)foo(A)\n  {', [0, 14], [0, 6]],
      ['{\nf(f(\n\n}  b)', 'vj$i(cZ<Esc>', '{\nf(f(\nZ)', [2, 0], [1, 1]],
      // Un objeto que falla deja la columna deseada en el cursor: `k` ya no va al final.
      ['  b)\nabab\nhey', '$vji{ky$p', '  b)\nababb\nhey', [1, 4], [1, 3]],
      // `2$` en la última línea falla, como en Vim.
      ['abc\ndef', 'j2$x', 'abc\ndf', [1, 1], [0, 1]],
      // `p` por caracteres con un registro por líneas parte la línea y pone las líneas en medio.
      ['abc\ndefgh\nx', 'yyjlv$p', 'abc\nd\nabc\nx', [2, 0]],
      ['abc\n\nx', 'yyjvp', 'abc\n\nabc\nx', [2, 0]],
      ['abc\ndefgh\nx', 'yyjllvlp', 'abc\nde\nabc\nh\nx', [2, 0]],
      // Si lo de adentro no agranda la selección, el par de afuera se busca solo hacia atrás: sin él, falla.
      ['f(a, (b))\nx', 'v$i(d', 'f(x', [0, 2], [0, 2]],
      ['x ((a b)) y', 'vi(i(i(d', 'x () y', [0, 3], [0, 4]],
      ['{{\n  x\n}}', 'vi{i{i{d', '{}', [0, 1], [1, 2]],
    ];
    for (const [text, keys, expected, cursor, start] of cases) {
      const v = run(text, keys, start);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });

  it('la selección llega a la columna del salto de línea', () => {
    const v = run('abc\ndef', 'v$');
    expect(v.cursor).toEqual([0, 3]);
    expect(v.selection).toEqual({ start: [0, 0], end: [0, 3], linewise: false });
    v.type('<Esc>');
    expect(v.cursor).toEqual([0, 2]);
  });

  // Lo esperado sale de `loop.py vim` (Vim 9.1, `current_word` de textobject.c).
  it('aw e iw agrandan la selección como Vim', () => {
    const cases: [string, string, string, Pos, Pos?][] = [
      // Con más de un carácter seleccionado, cada objeto se agrega hacia donde está el cursor.
      ['uno dos tres', 'vawawd', 'tres', [0, 0]],
      ['uno dos tres', 'vawawrX', 'XXXXXXXXtres', [0, 0]],
      ['uno dos tres', 'viwiwiwd', ' tres', [0, 0]],
      ['uno dos tres cuatro', '$vbawd', 'uno dos ', [0, 7]],
      ['uno dos tres', '$vbiwiwd', 'uno ', [0, 3]],
      // Desde el salto de línea, el objeto siguiente está en la línea de abajo.
      ['uno\ndos tres', 'v$awd', 'tres', [0, 0]],
      // Un objeto que no encuentra lo que busca deja el cursor donde llegó, aunque sea el salto del final del buffer.
      ['ab    ', 'llvawrX', 'abXXXX', [0, 2]],
      ['    ', 'vhiwllx', '   ', [0, 2], [0, 2]],
      ['}é  foo    ', 'vbawawlx', '} ', [0, 1], [0, 9]],
      // Con cuenta, el ancla pasa al principio del primer objeto aunque los demás no estén.
      ['foo   ', 'v2iwlc<Esc>', 'foo', [0, 2], [0, 5]],
      // Por líneas, el objeto deja la selección por caracteres.
      ['uno dos', 'Vawd', 'dos', [0, 0]],
    ];
    for (const [text, keys, expected, cursor, start] of cases) {
      const v = run(text, keys, start);
      expect(v.text, keys).toBe(expected);
      expect(v.cursor, keys).toEqual(cursor);
    }
  });
});

describe('bloque visual (Ctrl-v)', () => {
  const T = 'abcd\nefgh\nijkl';
  const U = 'uno dos\nab\ntres cuatro\n\ncinco';
  const C = 'abc\nx\nabc';
  // Cada fila salió de `loop.py vim TEXTO TECLAS` (Vim 9 de verdad, Loop 113): entrar, moverse, `o` y `O`, `d`, `x`,
  // `X`, `D`, `y`, `Y`, `r`, `~`, `u`, `U`, `.`, deshacer y poner el bloque con `p` y `P` (con cuenta, rellenando las
  // líneas cortas y agregando las que faltan).
  const cases: [string, string, string, string, Pos][] = [
    [T, '<C-v>', 'abcd\nefgh\nijkl', 'visual-block', [0, 0]],
    [T, '<C-v>j', 'abcd\nefgh\nijkl', 'visual-block', [1, 0]],
    [T, '<C-v>jl', 'abcd\nefgh\nijkl', 'visual-block', [1, 1]],
    [T, '<C-v>jld', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlx', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jly', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlyP', 'ababcd\nefefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jldp', 'cabd\ngefh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jldP', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jldu', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jldjp', 'cd\ngabh\niefjkl', 'normal', [1, 1]],
    [T, '<C-v>jld$p', 'cdab\nghef\nijkl', 'normal', [0, 2]],
    [T, '<C-v>jlo', 'abcd\nefgh\nijkl', 'visual-block', [0, 0]],
    [T, '<C-v>jlO', 'abcd\nefgh\nijkl', 'visual-block', [1, 0]],
    [T, '<C-v>jlO<Esc>', 'abcd\nefgh\nijkl', 'normal', [1, 0]],
    [T, '<C-v>jl<Esc>', 'abcd\nefgh\nijkl', 'normal', [1, 1]],
    [T, '<C-v>jl<C-v>', 'abcd\nefgh\nijkl', 'normal', [1, 1]],
    [T, '<C-v>jlv', 'abcd\nefgh\nijkl', 'visual', [1, 1]],
    [T, 'vj<C-v>', 'abcd\nefgh\nijkl', 'visual-block', [1, 0]],
    [T, 'Vj<C-v>', 'abcd\nefgh\nijkl', 'visual-block', [1, 0]],
    [T, '<C-v>jV', 'abcd\nefgh\nijkl', 'visual-line', [1, 0]],
    [U, 'l<C-v>jjld', 'u dos\na\nts cuatro\n\ncinco', 'normal', [0, 1]],
    [U, 'l<C-v>jjlD', 'u\na\nt\n\ncinco', 'normal', [0, 0]],
    [U, '<C-v>jj$d', '\n\n\n\ncinco', 'normal', [0, 0]],
    [U, '<C-v>jj$y$p', 'uno dosuno dos\nab     ab\ntres cutres cuatroatro\n\ncinco', 'normal', [0, 7]],
    [U, '<C-v>jjjjd', 'no dos\nb\nres cuatro\n\ninco', 'normal', [0, 0]],
    [U, '5l<C-v>jjd', 'uno ds\nab\ntres uatro\n\ncinco', 'normal', [0, 5]],
    [U, '5l<C-v>jjdu', 'uno dos\nab\ntres cuatro\n\ncinco', 'normal', [0, 5]],
    [U, '5l<C-v>jjy', 'uno dos\nab\ntres cuatro\n\ncinco', 'normal', [0, 5]],
    [U, '5l<C-v>jjyP', 'uno doos\nab    \ntres ccuatro\n\ncinco', 'normal', [0, 5]],
    [U, 'l<C-v>jjld.', 'uos\na\ntcuatro\n\ncinco', 'normal', [0, 1]],
    [T, '<C-v>jld.', '\n\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlr*', '**cd\n**gh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jl~', 'ABcd\nEFgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlU', 'ABcd\nEFgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlu', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'l<C-v>jlyjjp', 'abcd\nefgh\nijbckl\n  fg', 'normal', [2, 2]],
    [T, 'l<C-v>jjlyGo<Esc>p', 'abcd\nefgh\nijkl\nbc\nfg\njk', 'normal', [3, 0]],
    [T, '<C-v>jly2p', 'aababbcd\neefeffgh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jlyu', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlyx', 'bcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlr*u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'll<C-v>jhhd', 'd\nh\nijkl', 'normal', [0, 0]],
    [T, 'll<C-v>jhhdu', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jl"ay"ap', 'aabbcd\neeffgh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>2jd', 'bcd\nfgh\njkl', 'normal', [0, 0]],
    [U, '$<C-v>jd', 'un\nab\ntres cuatro\n\ncinco', 'normal', [0, 1]],
    [U, '$<C-v>jjd', 'uno do\nab\ntres c\n\ncinco', 'normal', [0, 5]],
    [T, '<C-v>jlD', '\n\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlX', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlY', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlYP', 'ababcd\nefefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlyo<C-r>"<Esc>', 'abcd\nab\nef\nefgh\nijkl', 'normal', [2, 1]],
    [U, '5l<C-v>jd', 'uns\nab\ntres cuatro\n\ncinco', 'normal', [0, 2]],
    [U, '5l<C-v>j', 'uno dos\nab\ntres cuatro\n\ncinco', 'visual-block', [1, 2]],
    [U, '5l<C-v>jj', 'uno dos\nab\ntres cuatro\n\ncinco', 'visual-block', [2, 5]],
    [U, 'l<C-v>j$d', 'u\na\ntres cuatro\n\ncinco', 'normal', [0, 0]],
    [U, 'l<C-v>j$', 'uno dos\nab\ntres cuatro\n\ncinco', 'visual-block', [1, 2]],
    [U, 'l<C-v>j$jd', 'u\na\nt\n\ncinco', 'normal', [0, 0]],
    [U, 'l<C-v>j$hd', 'uo dos\na\ntres cuatro\n\ncinco', 'normal', [0, 1]],
    [T, '<C-v>jl"_dp', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlyjvp', 'abcd\nabfgh\nefijkl', 'normal', [1, 0]],
    [T, '<C-v>jlo<Esc>', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlOo', 'abcd\nefgh\nijkl', 'visual-block', [0, 1]],
    [T, '<C-v>jlOd', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, 'l<C-v>j~u', 'abcd\nefgh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jldu<C-r>', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jl"ayu"aP', 'ababcd\nefefgh\nijkl', 'normal', [0, 0]],
    [U, 'jl<C-v>jlyP', 'uno dos\nab b\ntreres cuatro\n\ncinco', 'normal', [1, 1]],
    [U, 'jj$<C-v>kkd', 'uno dos\nab\ntres cu\n\ncinco', 'normal', [0, 6]],
    [T, '<C-v>G$d', '\n\n', 'normal', [0, 0]],
    [T, '<C-v>Gd', 'bcd\nfgh\njkl', 'normal', [0, 0]],
    [T, '<C-v>jwd', 'bcd\nfgh\njkl', 'normal', [0, 0]],
    [T, '<C-v>2ld', 'd\nefgh\nijkl', 'normal', [0, 0]],
    [C, 'l<C-v>jjlyP', 'abcbc\nx\nabcbc', 'normal', [0, 1]],
    [C, 'l<C-v>jjlygg$p', 'abcbc\nx  \nabcbc', 'normal', [0, 3]],
    [C, 'l<C-v>jjlygg$2p', 'abcbcbc\nx    \nabcbcbc', 'normal', [0, 3]],
    [C, 'l<C-v>jjlyggP', 'bcabc\n  x\nbcabc', 'normal', [0, 0]],
    [C, 'l<C-v>jjlyjp', 'abc\nxbc\na  bc\n bc', 'normal', [1, 1]],
    [C, 'l<C-v>jjlyj$p', 'abc\nxbc\na  bc\n bc', 'normal', [1, 1]],
    [C, 'l<C-v>jjly2P', 'abcbcbc\nx  \nabcbcbc', 'normal', [0, 1]],
    ['abc\n\nabc', 'l<C-v>jjlyjp', 'abc\nbc\n  abc\nbc', 'normal', [1, 0]],
    ['abc\n\nabc', 'l<C-v>jjlyjP', 'abc\nbc\n  abc\nbc', 'normal', [1, 0]],
    ['abc\n\nabc', 'l<C-v>jjly', 'abc\n\nabc', 'normal', [0, 1]],
    [T, 'lll<C-v>l', 'abcd\nefgh\nijkl', 'visual-block', [0, 4]],
    [T, '<C-v>$', 'abcd\nefgh\nijkl', 'visual-block', [0, 4]],
    [T, '<C-v>e', 'abcd\nefgh\nijkl', 'visual-block', [0, 3]],
    [T, '<C-v>jjjl', 'abcd\nefgh\nijkl', 'visual-block', [2, 1]],
    [T, '<C-v>G', 'abcd\nefgh\nijkl', 'visual-block', [2, 0]],
    [T, '<C-v>jl"ay"Ay"ap', 'apbcd\nefgh\nijkl', 'insert', [0, 2]],
    [T, 'l<C-v>jd..', 'a\ne\nijkl', 'normal', [0, 0]],
    [T, '<C-v>j$d.', '\n\nijkl', 'normal', [0, 0]],
    [T, '<C-v>j$y', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlr*j.', '**cd\n**gh\n**kl', 'normal', [1, 0]],
    [C, 'l<C-v>jjlyGo<C-r>"<Esc>', 'abc\nx\nabc\nbc\n\nbc', 'normal', [5, 1]],
    [C, 'l<C-v>jjldGo<C-r>"<Esc>', 'a\nx\na\nbc\n\nbc', 'normal', [5, 1]],
    [U, '5l<C-v>jjdP', 'uno dos\nab    \ntres cuatro\n\ncinco', 'normal', [0, 5]],
    [C, 'l<C-v>jjldP', 'bca\n  x\nbca', 'normal', [0, 0]],
    [C, 'l<C-v>jjldp', 'abc\nx\nabc', 'normal', [0, 1]],
    ['abc\nx\nabc\nxy', 'l<C-v>jjjlyGo<C-r>"<Esc>', 'abc\nx\nabc\nxy\nbc\n\nbc\ny', 'normal', [7, 0]],
    ['abcdef\nx\nabcdef', '3l<C-v>jjlyggP', 'deabcdef\n  x\ndeabcdef', 'normal', [0, 0]],
    ['abcdef\nx\nabcdef', '3l<C-v>jjlyggp', 'adebcdef\nx  \nadebcdef', 'normal', [0, 1]],
    // Un bloque hasta el final mide hasta su línea más larga; `O` no se mueve si la otra columna no está; `.` repite
    // aunque el bloque no haya cambiado nada.
    [U, '$<C-v>jjyGo<Esc>p', 'uno dos\nab\ntres cuatro\n\ncinco\ns\n      \nuatro', 'normal', [5, 0]],
    [U, '$<C-v>jjyGp', 'uno dos\nab\ntres cuatro\n\ncs    inco\n       \n uatro', 'normal', [4, 1]],
    [U, 'jjj$<C-v>yP', 'uno dos\nab\ntres cuatro\n\ncinco', 'normal', [3, 0]],
    ['\n\nab', '$<C-v>jy2P', ' \n \nab', 'normal', [0, 0]],
    [U, 'l<C-v>jjDGp', 'u\na\nt\n\ncno dos    inco\n b\n res cuatro', 'normal', [4, 1]],
    [U, '$<C-v>jjdGp', 'uno do\nab\ntres c\n\ncs    inco\n       \n uatro', 'normal', [4, 1]],
    ['ab\n\nabc', '<C-v>jjr-u', 'ab\n\nabc', 'normal', [0, 0]],
    ['\n\nx', '<C-v>jdj.', '\n\n', 'normal', [1, 0]],
    ['\n\nx', '<C-v>j~j.', '\n\nX', 'normal', [1, 0]],
    ['ab\nabcd', '<C-v>jl$O', 'ab\nabcd', 'visual-block', [1, 0]],
    ['ab\nabcd', 'l<C-v>jlO', 'ab\nabcd', 'visual-block', [1, 1]],
    ['abcd\nab', 'lll<C-v>jOd', 'ab\nab', 'normal', [0, 1]],
    // De la revisión: `Vp` con un bloque, `"A` que agrega un bloque, `Vj<C-v>` desde una línea más larga, `<C-r>` de
    // un bloque que empieza en líneas vacías y `}` hasta el final del buffer en visual.
    ['hola\nmundo', '<C-v>jlyVp', 'ho\nmu\nmundo', 'normal', [0, 0]],
    ['hola\nmundo', '<C-v>jlyVP', 'ho\nmu\nmundo', 'normal', [0, 0]],
    ['hola\nmundo', '<C-v>jlyjVp', 'hola\nho\nmu', 'normal', [1, 0]],
    ['hola', '<C-v>lyVp', 'ho', 'normal', [0, 0]],
    ['hola\nmundo', '<C-v>jlyVjp', 'ho\nmu', 'normal', [0, 0]],
    ['  hola\nmundo', '<C-v>jllyjVp', '  hola\n  h\nmun', 'normal', [1, 2]],
    ['hola\nmundo', '<C-v>jl"ay<C-v>j"Ay"aP', 'hohola\nmumundo\nh\nm', 'normal', [0, 0]],
    ['hola\nmundo', '<C-v>jl"ay<C-v>j"Ay"ap', 'hhoola\nmmuundo\n h\n m', 'normal', [0, 1]],
    ['abcdef\nab', 'llVj<C-v>d', 'abdef\nab', 'normal', [0, 2]],
    ['abcdef\nab', 'llVj', 'abcdef\nab', 'visual-line', [1, 2]],
    ['abc\n\n\nabc', 'j<C-v>jjldu<C-r>', 'abc\n\n\nc', 'normal', [1, 0]],
    ['abc\nx\nabcd', 'l<C-v>jjlr*u<C-r>', 'a**\nx\na**d', 'normal', [0, 1]],
    ['x\ntres', 'v}', 'x\ntres', 'visual', [1, 3]],
    ['x\ntres', 'V}', 'x\ntres', 'visual-line', [1, 3]],
    ['x\ntres', '<C-v>}', 'x\ntres', 'visual-block', [1, 3]],
    ['x\ntres', 'd}', '', 'normal', [0, 0]],
  ];
  it.each(cases)('%j con %s', (text, keys, expected, mode, cursor) => {
    const v = run(text, keys);
    expect({ text: v.text, mode: v.mode, cursor: v.cursor }).toEqual({ text: expected, mode, cursor });
  });

  it('la selección dice las columnas del bloque, y tras `$` llega al final de cada línea', () => {
    expect(run(T, 'l<C-v>jl').selection).toEqual({ start: [0, 1], end: [1, 2], linewise: false, block: { left: 1, right: 2 } });
    expect(run(U, 'l<C-v>j$').selection?.block).toEqual({ left: 1, right: Infinity });
    // `h` después de `$` vuelve a un bloque con borde: el de la columna del cursor.
    expect(run(U, 'l<C-v>j$h').selection?.block).toEqual({ left: 1, right: 1 });
  });

  it('`r<Esc>` no reemplaza y deja el bloque seleccionado, como en Vim', () => {
    const v = run(T, '<C-v>jr<Esc>');
    expect({ text: v.text, mode: v.mode, cursor: v.cursor }).toEqual({ text: T, mode: 'visual-block', cursor: [1, 0] });
    expect(run(T, '<C-v>jr<Esc>lx').text).toBe('cd\ngh\nijkl');
  });

  it('`O` fuera de un bloque es `o`, como en Vim', () => {
    expect(run(T, 'vjlO').cursor).toEqual([0, 0]);
    expect(run(T, 'lVjO').cursor).toEqual([0, 1]);
  });
});

describe('bloque visual: c y p (Ctrl-v)', () => {
  const T = 'abcd\nefgh\nijkl';
  const U = 'uno dos\nab\ntres cuatro\n\ncinco';
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad, Loop 116). `c`, `s` y `C` borran el bloque y escriben en
  // su primera línea; al salir, lo escrito va a las demás, salvo a las que no llegan a la columna del bloque.
  const change: [string, string, string, string, Pos][] = [
    [T, '<C-v>jlcX<Esc>', 'Xcd\nXgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlc<Esc>', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlcXY<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlcX<Esc>j.', 'Xcd\nXh\nXkl', 'normal', [1, 0]],
    [T, '<C-v>jlcX<Esc>u<C-r>', 'Xcd\nXgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlsX<Esc>', 'Xcd\nXgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jjCX<Esc>', 'X\nX\nX', 'normal', [0, 0]],
    [T, 'l<C-v>jCX<Esc>', 'aX\neX\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jj$cX<Esc>', 'X\nX\nX', 'normal', [0, 0]],
    [T, 'l<C-v>jlcX<Esc>', 'aXd\neXh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jlcX<C-c>', 'Xcd\nXgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jl"acX<Esc>"ap', 'Xabcd\nXefgh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jlcX<Esc>p', 'Xabcd\nXefgh\nijkl', 'normal', [0, 1]],
    [U, '5l<C-v>jjcX<Esc>', 'uno dXs\nab\ntres Xuatro\n\ncinco', 'normal', [0, 5]],
    [U, 'l<C-v>jjjjcX<Esc>', 'uXo dos\naX\ntXes cuatro\n\ncXnco', 'normal', [0, 1]],
    [U, '5l<C-v>jj$cX<Esc>', 'uno dX\nab\ntres X\n\ncinco', 'normal', [0, 5]],
    [U, 'jj<C-v>jcX<Esc>', 'uno dos\nab\nXres cuatro\nX\ncinco', 'normal', [2, 0]],
    [U, '5l<C-v>jjCX<Esc>', 'uno dX\nab\ntres X\n\ncinco', 'normal', [0, 5]],
    [T, '<C-v>jlcX<Left>Y<Esc>', 'YXcd\nYXgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlc<BS>X<Esc>', 'Xcd\nXgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jl2cX<Esc>', 'Xcd\nXgh\nijkl', 'normal', [0, 0]],
    [U, 'jll<C-v>jcX<Esc>', 'uno dos\naX\ntXes cuatro\n\ncinco', 'normal', [1, 1]],
    [U, 'jll<C-v>jjcX<Esc>', 'uno dos\nX\nXes cuatro\nX\ncinco', 'normal', [1, 0]],
    [T, '<C-v>jlcX<Esc>.', 'Xd\nXh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlcX<CR>Y<Esc>', 'X\nYcd\ngh\nijkl', 'normal', [1, 0]],
    [T, '<C-v>jlcX<Down>Y<Esc>', 'Xcd\nXgYh\nijkl', 'normal', [1, 1]],
    [U, '5l<C-v>jjcX<Esc>u', 'uno dos\nab\ntres cuatro\n\ncinco', 'normal', [0, 5]],
    [T, '<C-v>jlcXY<Esc>', 'XYcd\nXYgh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jlcX<Down>Y<Esc>u', 'Xcd\ngh\nijkl', 'normal', [1, 1]],
    ['ab\nabcd\nabcd', 'll<C-v>jjcX<Esc>', 'aX\naXcd\naXcd', 'normal', [0, 1]],
    [T, '<C-v>jlcX<Esc>u<C-r>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'l<C-v>jCX<Esc>j.', 'aX\neX\niX', 'normal', [1, 1]],
    [T, '<C-v>jj$cX<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jj$cX<Esc>u<C-r>', 'X\nX\nX', 'normal', [0, 0]],
    [U, '<C-v>jjjjcab<Esc>', 'abno dos\nabb\nabres cuatro\nab\nabinco', 'normal', [0, 1]],
    [U, '<C-v>jjjj$c;<Esc>', ';\n;\n;\n;\n;', 'normal', [0, 0]],
    ['  if x:\n  y = 1\n\n  z = 2', 'll<C-v>jjjc# <Esc>', '  # f x:\n  #  = 1\n\n  #  = 2', 'normal', [0, 3]],
    ['  if x:\n  y = 1\n\n  z = 2', '<C-v>jjjlc--<Esc>', '--if x:\n--y = 1\n--\n--z = 2', 'normal', [0, 1]],
    [T, 'qq<C-v>jlcX<Esc>jq@q', 'Xcd\nXh\nXkl', 'normal', [2, 0]],
    [T, '<C-v>jlcX<Esc>jj.', 'Xcd\nXgh\nXkl', 'normal', [2, 0]],
    [T, '<C-v>jlcab<BS>c<Esc>', 'accd\nacgh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jlc<C-w>X<Esc>', 'Xcd\nXgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlc<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [U, 'jjj<C-v>jc<Esc>u', 'uno dos\nab\ntres cuatro\n\ncinco', 'normal', [3, 0]],
    [T, '<C-v>jjcX<Esc>', 'Xbcd\nXfgh\nXjkl', 'normal', [0, 0]],
    [T, '$<C-v>jjcX<Esc>', 'abcX\nefgX\nijkX', 'normal', [0, 3]],
    [T, '$<C-v>jjhcX<Esc>', 'abcX\nefgX\nijkX', 'normal', [0, 3]],
    [T, '<C-v>jlsX<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'l<C-v>jCX<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 1]],
  ];
  // `p` y `P` borran el bloque y ponen el registro: un bloque en su columna, un texto de una línea en cada línea, uno de
  // varias en la primera, y uno por líneas debajo (`p`) o encima (`P`). Con `p` el borrado queda en el registro.
  const put: [string, string, string, string, Pos][] = [
    [T, 'yiw<C-v>jlp', 'abcdcd\nabcdgh\nijkl', 'normal', [0, 3]],
    [T, 'yl<C-v>jlp', 'acd\nagh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jly$<C-v>jp', 'abcab\nefgef\nijkl', 'normal', [0, 3]],
    [T, '<C-v>jlyll<C-v>jp', 'ababd\nefefh\nijkl', 'normal', [0, 2]],
    [T, '<C-v>jlyll<C-v>jP', 'ababd\nefefh\nijkl', 'normal', [0, 2]],
    [T, 'yyj<C-v>jlp', 'abcd\ngh\nkl\nabcd', 'normal', [3, 0]],
    [T, 'yiw<C-v>jlpu', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'yiw<C-v>jlp.', 'abcd\nabch\nijkl', 'normal', [0, 3]],
    [T, '<C-v>jlyll<C-v>jlp', 'abab\nefef\nijkl', 'normal', [0, 2]],
    [T, 'yiw<C-v>jl2p', 'abcdabcdcd\nabcdabcdgh\nijkl', 'normal', [0, 7]],
    [T, 'yl<C-v>jjP', 'abcd\nafgh\najkl', 'normal', [0, 0]],
    [T, 'yiw<C-v>jl"_P', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlyjl<C-v>jlp', 'abcd\neabh\niefl', 'normal', [1, 1]],
    [U, 'yiw5l<C-v>jjp', 'uno dunos\nab\ntres unouatro\n\ncinco', 'normal', [0, 7]],
    [T, 'yiw<C-v>jj$p', 'abcd\nabcd\nabcd', 'normal', [0, 3]],
    [T, 'yiw<C-v>jlpp', 'abcdabcd\nabcdefgh\nijkl', 'normal', [0, 4]],
    [T, '<C-v>jjyl<C-v>jp', 'aacd\neegh\niijkl', 'normal', [0, 1]],
    [T, 'yyj<C-v>jlP', 'abcd\nabcd\ngh\nkl', 'normal', [1, 0]],
    [T, 'yyj<C-v>jl2p', 'abcd\ngh\nkl\nabcd\nabcd', 'normal', [3, 0]],
    [T, 'vjyG<C-v>lp', 'abcd\nefgh\nabcd\nekl', 'normal', [2, 0]],
    [T, 'vjy<C-v>jlp', 'abcd\necd\ngh\nijkl', 'normal', [0, 0]],
    [T, 'vjyl<C-v>jlp', 'aabcd\ned\neh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jlyl<C-v>jl2p', 'aababd\neefefh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jjylll<C-v>p', 'abca\nefgeh\nijkil', 'normal', [0, 3]],
    [U, '<C-v>jly5l<C-v>jjp', 'uno duns\nab   ab\ntres uatro\n\ncinco', 'normal', [0, 5]],
    [U, 'yiwjjj<C-v>jp', 'uno dos\nab\ntres cuatro\nuno\nunoinco', 'normal', [3, 2]],
    [U, 'yiwl<C-v>jjjjp', 'uunoo dos\nauno\ntunoes cuatro\n\ncunonco', 'normal', [0, 3]],
    [T, '<C-v>jjyl<C-v>j$p', 'aa\nee\niijkl', 'normal', [0, 1]],
    [T, '<C-v>jly<C-v>jlpu', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'll<C-v>jly0<C-v>jlpu', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'yiw<C-v>jlP', 'abcdcd\nabcdgh\nijkl', 'normal', [0, 3]],
    [T, 'yy<C-v>jlp', 'cd\ngh\nabcd\nijkl', 'normal', [2, 0]],
    [T, 'yy<C-v>jlP', 'abcd\ncd\ngh\nijkl', 'normal', [0, 0]],
    [T, 'yiw<C-v>jlPp', 'abcdabcdcd\nabcdgh\nijkl', 'normal', [0, 7]],
    ['ab\nabcd\nabcd', 'yiwjll<C-v>jkkp', 'abab\nababd\nabcd', 'normal', [0, 3]],
    ['abcd\nab\nabcd', 'yiwll<C-v>jjp', 'ababcdd\nababcd\nababcdd', 'normal', [0, 5]],
    ['abcd\nab\nabcd', '<C-v>jyll<C-v>jjp', 'abad\naba\nabd', 'normal', [0, 2]],
    [T, 'yiw<C-v>jl"ap', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '"ayiw<C-v>jl"ap', 'abcdcd\nabcdgh\nijkl', 'normal', [0, 3]],
    [T, '"ayiw<C-v>jl"apu<C-r>', 'abcdcd\nabcdgh\nijkl', 'normal', [0, 0]],
    [T, 'yiw<C-v>jl"_p', 'cd\ngh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl\nmnop', '<C-v>jjlyjl<C-v>jjp', 'abcd\neabgh\niefkl\nmijop', 'normal', [1, 1]],
    [T, '<C-v>jjlyG$p', 'abcd\nefgh\nijklab\n    ef\n    ij', 'normal', [2, 4]],
    [T, '<C-v>jlyG<C-v>p', 'abcd\nefgh\nabjkl\nef', 'normal', [2, 0]],
    [U, 'yiwG<C-v>kkkkp', 'unono dos\nunob\nunores cuatro\nuno\nunoinco', 'normal', [0, 2]],
    [U, 'yy<C-v>jjp', 'no dos\nb\nres cuatro\nuno dos\n\ncinco', 'normal', [3, 0]],
    [U, 'yyG<C-v>kP', 'uno dos\nab\ntres cuatro\nuno dos\n\ninco', 'normal', [3, 0]],
    [T, 'yiw<C-v>jl3P', 'abcdabcdabcdcd\nabcdabcdabcdgh\nijkl', 'normal', [0, 11]],
    [T, 'yiw<C-v>jlpj.', 'abcdcd\nabch\nijk', 'normal', [1, 3]],
    [T, '"ayl<C-v>jj"ap', 'abcd\nafgh\najkl', 'normal', [0, 0]],
    [T, '<C-v>jl"byl<C-v>jj"bp', 'aabcd\neefgh\nikl', 'normal', [0, 1]],
    [T, 'yiw<C-v>jlp<C-r>', 'abcdcd\nabcdgh\nijkl', 'normal', [0, 3]],
    [T, 'yiw<C-v>jlpu<C-r>', 'abcdcd\nabcdgh\nijkl', 'normal', [0, 0]],
    [T, 'yiw<C-v>jlpu<C-r>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'yiw<C-v>jlp<C-v>jlp', 'abcabd\nabcefh\nijkl', 'normal', [0, 3]],
  ];
  it.each([...change, ...put])('%j con %s', (text, keys, expected, mode, cursor) => {
    const v = run(text, keys);
    expect({ text: v.text, mode: v.mode, cursor: v.cursor }).toEqual({ text: expected, mode, cursor });
  });
});

describe('bloque visual: columnas de la pantalla, con tabs y emojis (#207)', () => {
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad, Loop 168). Un tab a medias se parte en espacios; un emoji,
  // que no se puede partir, entra entero.
  const cases: [string, string, Pos, string, Pos][] = [
    ['a\tb\tcd\nabcdefghijkl', '<C-v>jd', [0, 1], 'ab\tcd\naijkl', [0, 1]],
    ['abcdefghijkl\na\tb\tcd', 'll<C-v>jld', [0, 1], 'abcjkl\na  \tcd', [0, 3]],
    ['abcdefghijkl\na\tb\tcd', 'l<C-v>jllyP', [0, 1], 'abcdefghijkl    cdefghijkl\na       b\t      b\tcd', [0, 2]],
    ['a👋b👋c\nabcdefgh', '<C-v>jd', [0, 1], 'ab👋c\nadefgh', [0, 1]],
    ['abcdefgh\na👋b👋c', '<C-v>jd', [0, 2], 'adefgh\nab👋c', [0, 1]],
    ['abcdefgh\na👋b👋c', '<C-v>jlrx', [0, 2], 'abxxefgh\na xx👋c', [0, 2]],
    ['abcdefgh\na👋b👋c', '<C-v>jyp', [0, 2], 'abbccdefgh\na 👋👋b👋c', [0, 2]],
    ['abcdefgh\na👋b👋c', '<C-v>jcX<Esc>', [0, 2], 'aXdefgh\naXb👋c', [0, 1]],
    ['\tif\n\tx', '<C-v>jd', [0, 0], 'if\nx', [0, 0]],
    ['\tif\nabcdefghijk', '<C-v>jrx', [0, 0], 'xxxxxxxxif\nxxxxxxxxijk', [0, 0]],
    ['日本語\nabcdefg', '<C-v>jd', [0, 1], '日語\nabefg', [0, 1]],
    ['日本語\nabcdefg', '<C-v>jlr👋', [1, 1], '日本語\na👋defg', [1, 1]],
    ['}\n    abcdefgh', '<C-v>jllr👋', [0, 0], '\n👋  abcdefgh', [0, 0]],
    ['\tif\n\t\tx', '<C-v>jIX<Esc>', [0, 1], '\tXif\n\tX\tx', [0, 1]],
    ['\tif\n\t\tx', '<C-v>jAX<Esc>', [0, 1], '\tif      X\n\t\tXx', [0, 1]],
    ['\tif\nabcdefghijklmnop', '<C-v>jIX<Esc>', [0, 1], '\tXif\nabcdefghXijklmnop', [0, 1]],
    ['\tif\nabcdefghijklmnop', '<C-v>jlAX<Esc>', [0, 1], '\tifX\nabcdefghijXklmnop', [0, 1]],
    ['\tif\nab\n\tx', '<C-v>jjAX<Esc>', [0, 1], '\tiXf\nab       X\n\txX', [0, 1]],
    ['\tif\nabcdefghijk\n\txyz', '<C-v>jjcX<Esc>', [0, 1], '\tXf\nabcdefghXjk\n\tXyz', [0, 1]],
    ['\tif\n\t\tx\n\ty', '<C-v>jIab<Esc>jj.', [0, 1], '\tabif\n\tab\tx\n\taby', [2, 1]],
    ['\t\ty := 1\n}\n    abcdef', '<C-v>jw2IZ<Esc>', [0, 2], 'ZZ\t\ty := 1\n}\n    abcdef', [0, 1]],
    ['\t\tres\nx', '<C-v>jl2IZ<Esc>', [0, 1], 'ZZ\t\tres\nxZ', [0, 0]],
    ['\tgo()\n\t\ty\n}', '<C-v>ljjCZ<Esc>', [0, 2], 'Z \n Z\n}Z', [0, 0]],
    ['\tdos\n\t\ttres', '<C-v>jlO~', [0, 2], '\tDOS\n\t\ttres', [0, 1]],
    ['a👋b👋c d\nabcdefgh', '<C-v>jlOlx', [0, 2], 'ab👋c d\nadefgh', [0, 1]],
    ['é\nabc', 'l<C-v>jyP', [0, 0], 'éé\naabc', [0, 0]],
    ['日本語 abc\nabcdefghij', '<C-v>jlyjP', [0, 1], '日本語 abc\nab本cdefghij\n  cd', [1, 2]],
    ['ab\ncd\n\tuno\n\tdos', 'l<C-v>jyjjvlp', [0, 0], 'ab\ncd\nbno\nd\tdos', [2, 0]],
    ['uno\n\tab\nabcdefghij', 'yw<C-v>jp', [0, 0], 'uno\nunoab\nabcdefghij', [0, 2]],
    ['uno\n\tab\nabcdefghijk', 'ywjl<C-v>jp', [0, 0], 'uno\n\tunob\nabcdefghunojk', [1, 3]],
    ['uno\ndos\n\tab\nabcdefghijk', 'yyjj<C-v>jp', [0, 0], 'uno\ndos\nab\nijk\nuno', [4, 0]],
    // `$` y después `O`: el bloque vuelve a las columnas de sus esquinas.
    ['abcdefgh\nab', '<C-v>j$Od', [0, 3], 'abefgh\nab', [0, 2]],
    ['abcdefgh\nabcdef', '<C-v>j$Od', [0, 3], 'abch\nabc', [0, 3]],
    ['ab👋Y👋XcXXcYéXc\nY', 'yl<C-v>llypgvd', [0, 4], 'ab👋X👋XcXXcYéXc\nY', [0, 4]],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

describe('bloque visual: I y A (Ctrl-v)', () => {
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad, Loop 114): `I` y `A` en un bloque, con `$`, con cuenta,
  // con líneas cortas o vacías, con `.` (también tras `$`, que repite hasta el final de cada línea), deshacer y
  // rehacer, Enter o una flecha que lo dejan sin copiar, flechas y Retroceso a la izquierda de donde empezó, y `d` con
  // `$.`. Las de Retroceso usan `backspace=indent,eol,start`, como el editor.
  const cases: [string, string, string, string, Pos][] = [
    ['abcd\nefgh\nijkl', '<C-v>jjI#<Esc>', '#abcd\n#efgh\n#ijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI# <Esc>', '# abcd\n# efgh\n# ijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'l<C-v>jlI-<Esc>', 'a-bcd\ne-fgh\nijkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', 'l<C-v>jlA-<Esc>', 'abc-d\nefg-h\nijkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', '<C-v>jj$A;<Esc>', 'abcd;\nefgh;\nijkl;', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI#<Esc>j.', '#abcd\n##efgh\n##ijkl', 'normal', [1, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI#<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI#<Esc>u<C-r>', '#abcd\n#efgh\n#ijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'l<C-v>jlA-<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 3]],
    ['abcd\nefgh\nijkl', '<C-v>jjIx<BS><Esc>', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI<Esc>', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjIab<CR>c<Esc>', 'ab\ncabcd\nefgh\nijkl', 'normal', [1, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI#<C-c>', '#abcd\n#efgh\n#ijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jj3I#<Esc>', '###abcd\n###efgh\n###ijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjIab<Left>c<Esc>', 'acbabcd\nacbefgh\nacbijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjIab<Esc>', 'ababcd\nabefgh\nabijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'll<C-v>jjIab<Left><Left>c<Esc>', 'abcabcd\nefcabgh\nijcabkl', 'normal', [0, 2]],
    ['abcd\nefgh\nijkl', '<C-v>jjIa<Down>b<Esc>', 'aabcd\nebfgh\nijkl', 'normal', [1, 1]],
    ['abcd\nefgh\nijkl', '<C-v>jjA<Esc>', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjAab<Esc>.', 'aababbcd\neababfgh\niababjkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'll<C-v>jjAab<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 3]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'l<C-v>jjjjI#<Esc>', 'u#no dos\na#b\nt#res cuatro\n\nc#inco', 'normal', [0, 1]],
    ['uno dos\nab\ntres cuatro\n\ncinco', '5l<C-v>jjI#<Esc>', 'uno d#os\nab\ntres #cuatro\n\ncinco', 'normal', [0, 5]],
    ['uno dos\nab\ntres cuatro\n\ncinco', '5l<C-v>jjA#<Esc>', 'uno do#s\nab    #\ntres c#uatro\n\ncinco', 'normal', [0, 5]],
    ['uno dos\nab\ntres cuatro\n\ncinco', '5l<C-v>jjjjA#<Esc>', 'uno do#s\nab    #\ntres c#uatro\n      #\ncinco #', 'normal', [0, 5]],
    ['uno dos\nab\ntres cuatro\n\ncinco', '<C-v>jjjj$A;<Esc>', 'uno dos;\nab;\ntres cuatro;\n;\ncinco;', 'normal', [0, 0]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'l<C-v>jj$A;<Esc>', 'uno dos;\nab;\ntres cuatro;\n\ncinco', 'normal', [0, 1]],
    ['uno dos\nab\ntres cuatro\n\ncinco', '5l<C-v>jj$A;<Esc>', 'uno dos;\nab;\ntres cuatro;\n\ncinco', 'normal', [0, 5]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'jll<C-v>jI#<Esc>', 'uno dos\na#b\nt#res cuatro\n\ncinco', 'normal', [1, 1]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'jll<C-v>jA#<Esc>', 'uno dos\nab#\ntr#es cuatro\n\ncinco', 'normal', [1, 1]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'jlll<C-v>jA#<Esc>', 'uno dos\nab#\ntr#es cuatro\n\ncinco', 'normal', [1, 1]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'jj<C-v>jI#<Esc>', 'uno dos\nab\n#tres cuatro\n#\ncinco', 'normal', [2, 0]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'jjj<C-v>jI#<Esc>', 'uno dos\nab\ntres cuatro\n#\n#cinco', 'normal', [3, 0]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'jjj<C-v>jA#<Esc>', 'uno dos\nab\ntres cuatro\n #\nc#inco', 'normal', [3, 0]],
    ['uno dos\nab\ntres cuatro\n\ncinco', 'jjj<C-v>kA#<Esc>', 'uno dos\nab\nt#res cuatro\n #\ncinco', 'normal', [2, 0]],
    ['uno dos\nab\ntres cuatro\n\ncinco', '5l<C-v>jjI#<Esc>u', 'uno dos\nab\ntres cuatro\n\ncinco', 'normal', [0, 5]],
    ['  if x:\n  y = 1\n\n  z = 2', '<C-v>jjjI# <Esc>', '#   if x:\n#   y = 1\n# \n#   z = 2', 'normal', [0, 0]],
    ['  if x:\n  y = 1\n\n  z = 2', 'll<C-v>jjjI# <Esc>', '  # if x:\n  # y = 1\n\n  # z = 2', 'normal', [0, 2]],
    ['  if x:\n  y = 1\n\n  z = 2', 'll<C-v>jjjA!<Esc>', '  i!f x:\n  y! = 1\n   !\n  z! = 2', 'normal', [0, 2]],
    ['  if x:\n  y = 1\n\n  z = 2', 'll<C-v>jjj$A!<Esc>', '  if x:!\n  y = 1!\n!\n  z = 2!', 'normal', [0, 2]],
    ['abcd\nefgh\nijkl', '<C-v>jjI#<Esc>jj.', '#abcd\n#efgh\n##ijkl', 'normal', [2, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI#<Esc>l.', '##abcd\n##efgh\n##ijkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', 'l<C-v>jlA-<Esc>j.', 'abc-d\nefg--h\nijk-l', 'normal', [1, 1]],
    ['abcd\nefgh\nijkl', '<C-v>jj$A;<Esc>.', 'abcd;;\nefgh;;\nijkl;;', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjIab<BS><BS><BS>x<Esc>', 'xabcd\nxefgh\nxijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'l<C-v>jjIab<C-w>z<Esc>', 'azbcd\nezfgh\nizjkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', '<C-v>jjIa<Esc>u<C-r>', 'aabcd\naefgh\naijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'l<C-v>jlA-<Esc>u<C-r>', 'abc-d\nefg-h\nijkl', 'normal', [0, 3]],
    ['abcd\nefgh\nijkl', 'l<C-v>jlAx<Esc>0.', 'abxcxd\nefxgxh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjOI#<Esc>', '#abcd\n#efgh\n#ijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'lj<C-v>kI#<Esc>', 'a#bcd\ne#fgh\nijkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', 'G$<C-v>kkI#<Esc>', 'abc#d\nefg#h\nijk#l', 'normal', [0, 3]],
    ['abcd\nefgh\nijkl', 'G$<C-v>kkA#<Esc>', 'abcd#\nefgh#\nijkl#', 'normal', [0, 3]],
    ['ab\nabcd\nabcdef', '$<C-v>jjA!<Esc>', 'ab!\nabcd!\nabcdef!', 'normal', [0, 1]],
    ['ab\nabcd\nabcdef', 'G$<C-v>kkA!<Esc>', 'ab!\nabcd!\nabcdef!', 'normal', [0, 2]],
    ['abcdef\nab\nabcd', '<C-v>jj$A!<Esc>', 'abcdef!\nab!\nabcd!', 'normal', [0, 0]],
    ['abcdef\nab\nabcd', 'lll<C-v>jjA!<Esc>', 'abcd!ef\nab  !\nabcd!', 'normal', [0, 3]],
    ['abcdef\nab\nabcd', 'lll<C-v>jjI!<Esc>', 'abc!def\nab\nabc!d', 'normal', [0, 3]],
    ['abcd\nefgh\nijkl', 'qa<C-v>jI#<Esc>q', '#abcd\n#efgh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjI😀<Esc>', '😀abcd\n😀efgh\n😀ijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjIé<Esc>', 'éabcd\néefgh\néijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>I#<Esc>', '#abcd\nefgh\nijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'l<C-v>A#<Esc>', 'ab#cd\nefgh\nijkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', '<C-v>jjI#<Esc>:2<CR>.', '#abcd\n##efgh\n##ijkl', 'normal', [1, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjIx<C-r>a<Esc>', 'xabcd\nxefgh\nxijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jjIab<Right>c<Esc>', 'abacbcd\nabaefgh\nabaijkl', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', 'l<C-v>jjAab<Left>c<Esc>', 'abacbcd\nefacbgh\nijacbkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', 'l<C-v>jjAab<Left><Left><Left>c<Esc>', 'acbabcd\necbafgh\nicbajkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', '<C-v>jj$Aab<Left>c<Esc>', 'abcdacb\nefghacb\nijklacb', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jj$Aab<Left><Left><Left>c<Esc>', 'abccdab\nefgcdah\nijkcdal', 'normal', [0, 0]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjI<Left>x<Esc>', 'axbcdef\nghbijkl\nmnbopqr', 'normal', [0, 1]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjIy<Left><Left>x<Esc>', 'axbycdef\nghbyijkl\nmnbyopqr', 'normal', [0, 1]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjI<Left><Left>x<Esc>', 'xabcdef\nghbijkl\nmnbopqr', 'normal', [0, 0]],
    ['abcdef\nghijkl\nmnopqr', 'l<C-v>jjA<Left><Left>x<Esc>', 'xabcdef\nxghijkl\nxmnopqr', 'normal', [0, 0]],
    ['abcdef\nghijkl\nmnopqr', 'l<C-v>jjAy<Left><Left><Left>x<Esc>', 'xabycdef\nxaghijkl\nxamnopqr', 'normal', [0, 0]],
    ['abcdef\nghijkl\nmnopqr', 'l<C-v>jjAy<Left><Left>x<Esc>', 'axbycdef\ngxbhijkl\nmxbnopqr', 'normal', [0, 1]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjIy<Left>x<Esc>', 'abxycdef\nghxyijkl\nmnxyopqr', 'normal', [0, 2]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjIy<Right>x<Esc>', 'abycxdef\nghycijkl\nmnycopqr', 'normal', [0, 2]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjI<Right>x<Esc>', 'abcxdef\nghixjkl\nmnoxpqr', 'normal', [0, 3]],
    ['abcdef\nghijkl\nmnopqr', 'l<C-v>jjA<Right>x<Esc>', 'abcxdef\nghcijkl\nmncopqr', 'normal', [0, 1]],
    ['abcdef\nghijkl\nmnopqr', 'l<C-v>jjAy<Right>x<Esc>', 'abycxdef\nghycijkl\nmnycopqr', 'normal', [0, 1]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjIyz<Left>x<Esc>', 'abyxzcdef\nghyxzijkl\nmnyxzopqr', 'normal', [0, 2]],
    ['abcdef\nghijkl\nmnopqr', 'll<C-v>jjIy<Left>x<Left><Left>w<Esc>', 'awbxycdef\nghbxyijkl\nmnbxyopqr', 'normal', [0, 1]],
    ['abcdef\nghijkl\nmnopqr', 'l<C-v>jjA<Left>x<Esc>', 'axbcdef\ngxhijkl\nmxnopqr', 'normal', [0, 1]],
    ['abcdef\nghijkl\nmnopqr', 'l<C-v>jjAyy<Left><Left><Left><Left>x<Esc>', 'xabyycdef\nxabghijkl\nxabmnopqr', 'normal', [0, 0]],
    ['abcdefgh\nabcdefghijkl', '<C-v>jld$.', 'cdefg\ncdefg', 'normal', [0, 4]],
    ['abcdefgh\nabcdefghijkl', '<C-v>jld$h.', 'cdef\ncdefijkl', 'normal', [0, 3]],
    ['abcdefgh\nab\nabcdefgh', 'l<C-v>jjlllA-<Esc>$.', 'abcde-fgh-\nab   --\nabcde-fgh-', 'normal', [0, 8]],
    ['abcdefgh\nab\nabcdefgh', 'l<C-v>jjlllA-<Esc>$h.', 'abcde-fgh  -\nab   -     -\nabcde-fgh  -', 'normal', [0, 7]],
    ['abcd\nefgh\nijkl', '<C-v>jj2I#<Esc>j.', '##abcd\n####efgh\n####ijkl', 'normal', [1, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jj2I#<Esc>u', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    ['ab\nabcd\nabcdef', 'lll<C-v>ehwwA#<Esc>u<C-r>', 'ab     #\nabcd   #\nabcdef #', 'normal', [0, 2]],
    ['  if x:\n  y = 1\n\n  z = 2', 'w<C-v>jIab<Left><Esc>u.', '  ababif x:\n  aby = 1\n\n  z = 2', 'normal', [0, 2]],
    ['  if x:\n  y = 1\n\n  z = 2', '$<C-v>I<Left>#<Esc>j.', '  if #x:\n  y =# 1\n\n  z = 2', 'normal', [1, 5]],
    ['abcdef\nghijkl', 'll<C-v>j$I<Right>x<Esc>', 'abcxdef\nghcijkl', 'normal', [0, 2]],
    ['abcdef\nghijkl', 'll<C-v>j$I<Left>x<Esc>', 'axbcdef\nghbijkl', 'normal', [0, 1]],
    ['abcd\nefgh\nijkl', 'l<C-v>jjI<BS>z<Esc>', 'zbcd\nefgh\nijkl', 'normal', [0, 0]],
    ['ab\nabcd', 'jlll<C-v>kA<Esc>', 'ab  \nabcd', 'normal', [0, 3]],
    // De la revisión: Supr que une líneas, `$A` con flechas a la izquierda o Enter, y `w`/`e` que fallan tras `$`.
    ['ab\ncd', '$<C-v>jAx<Del><Esc>', 'abxcd', 'normal', [0, 1]],
    ['\nz\nz', '3l<C-v>jjjIx<Del><C-c>', 'xz\nz', 'normal', [0, 0]],
    ['ab\nab', 'll<C-v>j$Ax<Del><C-c>', 'abxab', 'normal', [0, 1]],
    ['ab\ncd\nef\ngh', '$<C-v>jAx<Del><Esc>', 'abxcd\nefxcd\ngh', 'normal', [0, 1]],
    ['x\nabc def\nab', '<C-v>jj$A<Left>x<Esc>', 'xx\nabc dexf\nabx', 'normal', [0, 0]],
    ['ab\nabcdef\nabc', '<C-v>jj$A<Left>x<Esc>', 'axb\nabcdexf\nabcx', 'normal', [0, 0]],
    ['abcdef\nabc def\nab', '<C-v>jj$A<Left><Left>x<Esc>', 'abcdxef\nabc dxef\nabx', 'normal', [0, 0]],
    ['abcd\nefgh\nijkl', '<C-v>jj$Aab<CR><Up>x<Esc>', 'xabcdab\n\nefgh\nijkl', 'normal', [0, 0]],
    ['ab\ncd', '$<C-v>jwAx<Esc>', 'ab x\ncd x', 'normal', [0, 1]],
    ['ab\ncd', '$<C-v>jeAx<Esc>', 'ab x\ncd x', 'normal', [0, 1]],
    ['let a = 1\nlet total = 20\nlet b = 3', '<C-v>jj$A;<Esc>', 'let a = 1;\nlet total = 20;\nlet b = 3;', 'normal', [0, 0]],
    ['let a = 1\nlet total = 20\nlet b = 3', '<C-v>jjA;<Esc>', 'l;et a = 1\nl;et total = 20\nl;et b = 3', 'normal', [0, 0]],
    ['ab\ncd', '$<C-v>jWAx<Esc>', 'ab x\ncd x', 'normal', [0, 1]],
    ['ab\ncd', '$<C-v>jbAx<Esc>', 'abx\ncdx', 'normal', [0, 0]],
    ['ab\ncd', '$<C-v>jlAx<Esc>', 'abx\ncdx', 'normal', [0, 1]],
    ['ab\ncd', '$<C-v>jwd', 'a\nc', 'normal', [0, 0]],
  ];
  it.each(cases)('%j con %s', (text, keys, expected, mode, cursor) => {
    const v = run(text, keys);
    expect({ text: v.text, mode: v.mode, cursor: v.cursor }).toEqual({ text: expected, mode, cursor });
  });

  it('mientras se escribe, solo cambia la primera línea; Esc lo copia a las demás', () => {
    const v = run('x = 1\ny = 2\nz = 3', '<C-v>jjI# ');
    expect({ text: v.text, mode: v.mode }).toEqual({ text: '# x = 1\ny = 2\nz = 3', mode: 'insert' });
    v.type('<Esc>');
    expect(v.text).toBe('# x = 1\n# y = 2\n# z = 3');
  });
});

describe('gv y p en visual', () => {
  const T = 'abcd\nefgh\nijkl';
  const U = 'uno dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve';
  const P = 'abcd efgh\nijkl mnop\nqrst';
  const R = 'abcd efgh\nijkl mnop\nyz12 3456\nqrst';
  type Row = [string, string, string, string, Pos, Pos?];
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad, Loop 117). `gv` vuelve a seleccionar la última selección,
  // en su modo; desde visual la cambia por la actual. Borrar o agregar líneas la corre, como `mark_adjust`, y deshacer
  // la devuelve. `o` y `d` después de `gv` dicen dónde quedaron el ancla y el cursor.
  const reselect: Row[] = [
    [T, 'gv', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'lgv', 'abcd\nefgh\nijkl', 'normal', [0, 1]],
    [T, '<C-v>jlcX<Esc>gv', 'Xcd\nXgh\nijkl', 'visual-block', [1, 1]],
    [T, '<C-v>jlcX<Esc>gvd', 'd\nh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlcX<Esc>gvo', 'Xcd\nXgh\nijkl', 'visual-block', [0, 0]],
    [T, 'vl<Esc>gv', 'abcd\nefgh\nijkl', 'visual', [0, 1]],
    [T, 'vl<Esc>jjgv', 'abcd\nefgh\nijkl', 'visual', [0, 1]],
    [T, 'vl<Esc>jjgvd', 'cd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vl<Esc>jjgvo', 'abcd\nefgh\nijkl', 'visual', [0, 0]],
    [T, 'lvjl<Esc>Ggvd', 'ah\nijkl', 'normal', [0, 1]],
    [T, 'Vj<Esc>Ggv', 'abcd\nefgh\nijkl', 'visual-line', [1, 0]],
    [T, 'Vj<Esc>Ggvd', 'ijkl', 'normal', [0, 0]],
    [T, 'Vj<Esc>Ggvo', 'abcd\nefgh\nijkl', 'visual-line', [0, 0]],
    [T, '<C-v>jl<Esc>Ggv', 'abcd\nefgh\nijkl', 'visual-block', [1, 1]],
    [T, '<C-v>jl<Esc>Ggvd', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>j$<Esc>ggvd', 'bcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>j$y0gvd', '\n\nijkl', 'normal', [0, 0]],
    [T, '<C-v>j$ygv', 'abcd\nefgh\nijkl', 'visual-block', [1, 4]],
    [T, 'vly0jgv', 'abcd\nefgh\nijkl', 'visual', [0, 1]],
    [T, 'vlyjgvy', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vl<Esc>jVgv', 'abcd\nefgh\nijkl', 'visual', [0, 1]],
    [T, 'vl<Esc>jVgvgv', 'abcd\nefgh\nijkl', 'visual-line', [1, 1]],
    [T, 'vl<Esc>jVgvgvd', 'abcd\nijkl', 'normal', [1, 0]],
    [T, 'vl<Esc>jVgv<Esc>gvd', 'cd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vjd0gv', 'fgh\nijkl', 'visual', [0, 0]],
    [T, 'vjdgvd', 'gh\nijkl', 'normal', [0, 0]],
    [T, 'Vjdgv', 'ijkl', 'visual-line', [0, 0]],
    [T, 'Vjdgvd', '', 'normal', [0, 0]],
    [T, 'Vdgvd', 'ijkl', 'normal', [0, 0]],
    [T, 'Vjygvd', 'ijkl', 'normal', [0, 0]],
    [T, 'vjyGgvd', 'fgh\nijkl', 'normal', [0, 0]],
    [T, 'vlyuxgv', 'bcd\nefgh\nijkl', 'visual', [0, 1]],
    [T, 'vjx2ugv', 'abcd\nefgh\nijkl', 'visual', [1, 0]],
    [T, 'llvlly0Dgv', '\nefgh\nijkl', 'visual', [0, 0]],
    [T, 'llvlly0Dgvd', 'efgh\nijkl', 'normal', [0, 0]],
    [T, '$vhy0Dgvd', 'efgh\nijkl', 'normal', [0, 0]],
    [T, 'v<Esc>gvv', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vl<Esc>gvV', 'abcd\nefgh\nijkl', 'visual-line', [0, 1]],
    [T, 'vl<Esc>gv<C-v>jd', 'cd\ngh\nijkl', 'normal', [0, 0]],
    [T, 'vlly$gvd', 'd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vjlyGp ggvd', 'bcd\nefgh\niabcd\nefjkl', 'normal', [0, 0]],
    [T, 'vl~gv', 'ABcd\nefgh\nijkl', 'visual', [0, 1]],
    [T, 'vl~gv~', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'Vjdpgvd', 'abcd\nefgh', 'normal', [0, 0]],
    [T, '<C-v>jjIX<Esc>gv', 'Xabcd\nXefgh\nXijkl', 'visual-block', [2, 0]],
    [T, '<C-v>jjIX<Esc>gvd', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, '<C-v>jlcX<Esc>j.gvd', 'd\n\nXkl', 'normal', [0, 0]],
    [T, 'vlld.gvd', 'h\nijkl', 'normal', [0, 0]],
    [T, 'viwygv', 'abcd\nefgh\nijkl', 'visual', [0, 3]],
    [T, 'vipygvd', '', 'normal', [0, 0]],
    [T, 'gvlll', 'abcd\nefgh\nijkl', 'normal', [0, 3]],
    [T, '3gv', 'abcd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vl<Esc>3gvd', 'cd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vl"ay"agvd', 'cd\nefgh\nijkl', 'normal', [0, 0]],
    [T, 'vjygvd', 'abcd\nefl', 'normal', [1, 2], [1, 2]],
    [T, 'vkygvd', 'abh\nijkl', 'normal', [0, 2], [1, 2]],
    [T, 'vhhjygvo', 'abcd\nefgh\nijkl', 'visual', [0, 3], [0, 3]],
    [U, '<C-v>jlcX<Esc>gvd', ' dos tres\ntro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vl<Esc>jjgvd', 'o dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'lvjl<Esc>Ggvd', 'utro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 1]],
    [U, 'Vj<Esc>Ggvd', 'seis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, '<C-v>jl<Esc>Ggvd', 'o dos tres\natro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, '<C-v>j$<Esc>ggvd', 'no dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, '<C-v>j$y0gvd', '\n\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vl<Esc>jVgvgvd', 'uno dos tres\nseis\n\nsiete ocho nueve', 'normal', [1, 0]],
    [U, 'vl<Esc>jVgv<Esc>gvd', 'o dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vjd0gv', 'uatro cinco\nseis\n\nsiete ocho nueve', 'visual', [0, 0]],
    [U, 'vjdgvd', 'atro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'Vjdgv', 'seis\n\nsiete ocho nueve', 'visual-line', [0, 0]],
    [U, 'Vjdgvd', '\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'Vdgvd', 'seis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'Vjygvd', 'seis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vjyGgvd', 'uatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vlyuxgv', 'no dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'visual', [0, 1]],
    [U, 'vjx2ugv', 'uno dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'visual', [1, 0]],
    [U, 'llvlly0Dgv', '\ncuatro cinco\nseis\n\nsiete ocho nueve', 'visual', [0, 0]],
    [U, 'llvlly0Dgvd', 'cuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, '$vhy0Dgvd', 'cuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vl<Esc>gv<C-v>jd', 'o dos tres\natro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vlly$gvd', ' dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vjlyGp ggvd', 'no dos tres\ncuatro cinco\nseis\n\nsuno dos tres\ncuiete ocho nueve', 'normal', [0, 0]],
    [U, 'Vjdpgvd', 'uno dos tres\ncuatro cinco\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, '<C-v>jjIX<Esc>gvd', 'uno dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, '<C-v>jlcX<Esc>j.gvd', ' dos tres\nro cinco\nXis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vlld.gvd', 'res\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vipygvd', '\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vl<Esc>3gvd', 'o dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vl"ay"agvd', 'o dos tres\ncuatro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 0]],
    [U, 'vjygvd', 'uno dos tres\ncus\n\nsiete ocho nueve', 'normal', [1, 2], [1, 2]],
    [U, 'vkygvd', 'untro cinco\nseis\n\nsiete ocho nueve', 'normal', [0, 2], [1, 2]],
  ];
  // `p` en visual guarda lo borrado en el registro sin nombre (`P` no) y pone lo que el registro tenía antes; con un
  // registro vacío, igual borra. Después, `gv` selecciona lo puesto. `ggVGp` no deja una línea vacía al final, y `Vy`
  // deja el cursor al principio de la primera línea, salvo que el cursor estuviera arriba del ancla.
  const put: Row[] = [
    [P, 'yiwvlpp', 'abcdabcd efgh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'yiwvlPp', 'abcdabcdcd efgh\nijkl mnop\nqrst', 'normal', [0, 7]],
    [P, 'yiwwvlp0p', 'aefbcd abcdgh\nijkl mnop\nqrst', 'normal', [0, 2]],
    [P, 'yiwwvlp"0p', 'abcd abcdabcdgh\nijkl mnop\nqrst', 'normal', [0, 12]],
    [P, 'yiwwviwpwviwp', 'abcd abcd\nefgh mnop\nqrst', 'normal', [1, 3]],
    [P, 'yiwwvlpu$p', 'abcd efghef\nijkl mnop\nqrst', 'normal', [0, 10]],
    [P, '"ayiwwvl"app', 'abcd abcdefgh\nijkl mnop\nqrst', 'normal', [0, 10]],
    [P, '"ayiwwvl"apP', 'abcd abcefdgh\nijkl mnop\nqrst', 'normal', [0, 9]],
    [P, 'yyjvlpp', 'abcd efgh\n\naijbcd efgh\nkl mnop\nqrst', 'normal', [2, 2]],
    [P, 'yyjvlpP', 'abcd efgh\n\nijabcd efgh\nkl mnop\nqrst', 'normal', [2, 1]],
    [P, 'yyjVpp', 'abcd efgh\nabcd efgh\nijkl mnop\nqrst', 'normal', [2, 0]],
    [P, 'yyjVPp', 'abcd efgh\nabcd efgh\nabcd efgh\nqrst', 'normal', [2, 0]],
    [P, 'yyjVp"0p', 'abcd efgh\nabcd efgh\nabcd efgh\nqrst', 'normal', [2, 0]],
    [P, 'yiwjVpp', 'abcd efgh\nabcd\nijkl mnop\nqrst', 'normal', [2, 0]],
    [P, 'yiwjVPp', 'abcd efgh\naabcdbcd\nqrst', 'normal', [1, 4]],
    [P, 'yiwjVp"0p', 'abcd efgh\naabcdbcd\nqrst', 'normal', [1, 4]],
    [P, 'yiwvjpp', 'abcdabcd efgh\nijkl mnop\nqrst', 'normal', [0, 4]],
    [P, 'yiwwvjpP', 'abcd abcefgh\nijkl mdnop\nqrst', 'normal', [0, 8]],
    [P, 'Vjyjjvlpp', 'abcd efgh\nijkl mnop\n\naqrbcd efgh\nijkl mnop\nst', 'normal', [3, 2]],
    [P, 'yiwvl"_pp', 'cabd efgh\nijkl mnop\nqrst', 'normal', [0, 2]],
    [P, 'yiwvlp.', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 3]],
    [P, 'yiwvlpw.p', 'abcdcd gefh\nijkl mnop\nqrst', 'normal', [0, 9]],
    [P, 'xvlpp', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 2]],
    [P, 'yiwvlp2p', 'abcdababcd efgh\nijkl mnop\nqrst', 'normal', [0, 7]],
    [P, 'yiwwvlpgvp', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 6]],
    [P, 'yiw$vp$p', 'abcd efgabcdh\nijkl mnop\nqrst', 'normal', [0, 12]],
    [P, 'vlyvlpp', 'ababcd efgh\nijkl mnop\nqrst', 'normal', [0, 3]],
    [P, 'yiwjvlpkp', 'abcdij efgh\nabcdkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'yiwwvlpu<C-r>p', 'abcd aefbcdgh\nijkl mnop\nqrst', 'normal', [0, 7]],
    [P, 'yiw<C-v>jlppp', 'abcdaabbcd efgh\nabcdiijjkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'vjywvlpgv', 'abcd abcd efgh\nigh\nijkl mnop\nqrst', 'visual', [1, 0]],
    [P, 'vjywvlpgvo', 'abcd abcd efgh\nigh\nijkl mnop\nqrst', 'visual', [0, 5]],
    [P, 'wvlvjywvlpgv', 'abcd efgh\nijkl mnopp\nqrst', 'visual', [1, 8]],
    [P, '<C-v>jlywvlpgv', 'abcd abgh\nijkl ijmnop\nqrst', 'visual', [1, 6]],
    [P, '<C-v>jlywvlpgvo', 'abcd abgh\nijkl ijmnop\nqrst', 'visual', [0, 5]],
    [P, '<C-v>jly<C-v>jlpgv', 'abcd efgh\nijkl mnop\nqrst', 'visual-block', [1, 1]],
    [P, '<C-v>jly<C-v>jlpgvo', 'abcd efgh\nijkl mnop\nqrst', 'visual-block', [0, 0]],
    [P, '<C-v>jlyjj<C-v>lpgvo', 'abcd efgh\nijkl mnop\nabst\nij', 'visual-block', [2, 0]],
    [P, 'wvl"qpgv', 'abcd gh\nijkl mnop\nqrst', 'visual', [0, 5]],
    [P, 'wvl"qpgvo', 'abcd gh\nijkl mnop\nqrst', 'visual', [0, 5]],
    [P, 'wvl"qp', 'abcd gh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'Vjy<C-v>jlpgvo', 'cd efgh\nkl mnop\nabcd efgh\nijkl mnop\nqrst', 'visual-block', [2, 0]],
    [P, 'yiwjVpgvo', 'abcd efgh\nabcd\nqrst', 'visual-line', [1, 0]],
    [P, 'yiwv$pgv', 'abcdijkl mnop\nqrst', 'visual', [0, 3]],
    [P, 'yiwvlppgv', 'abcdabcd efgh\nijkl mnop\nqrst', 'visual', [0, 3]],
    [P, 'yiwwvlpugv', 'abcd efgh\nijkl mnop\nqrst', 'visual', [0, 6]],
    [P, 'yiwwvlpugvo', 'abcd efgh\nijkl mnop\nqrst', 'visual', [0, 5]],
    [P, 'yiwwvlpu<C-r>gv', 'abcd abcdgh\nijkl mnop\nqrst', 'visual', [0, 8]],
    [P, 'yiwjVP', 'abcd efgh\nabcd\nqrst', 'normal', [1, 0]],
    [P, 'yiwjVp', 'abcd efgh\nabcd\nqrst', 'normal', [1, 0]],
    [P, 'yiwwjVp', 'abcd efgh\nabcd\nqrst', 'normal', [1, 0]],
    [P, 'yiwjVPu', 'abcd efgh\nijkl mnop\nqrst', 'normal', [1, 0]],
    [P, 'yiwwvlpgv', 'abcd abcdgh\nijkl mnop\nqrst', 'visual', [0, 8]],
    [P, 'yiwwvlpgvd', 'abcd gh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'yyjvlpgv', 'abcd efgh\n\nabcd efgh\nkl mnop\nqrst', 'visual', [2, 8]],
    [P, 'yyjvlpgvd', 'abcd efgh\n\n\nkl mnop\nqrst', 'normal', [2, 0]],
    [P, 'yiwjVpgv', 'abcd efgh\nabcd\nqrst', 'visual-line', [1, 3]],
    [P, 'yiwjVpgvd', 'abcd efgh\nqrst', 'normal', [1, 0]],
    [P, 'yyjVpgvd', 'abcd efgh\nqrst', 'normal', [1, 0]],
    [P, 'yyjVpgv', 'abcd efgh\nabcd efgh\nqrst', 'visual-line', [1, 8]],
    [P, 'yiw<C-v>jlpgv', 'abcdcd efgh\nabcdkl mnop\nqrst', 'visual-block', [0, 3]],
    [P, 'yiw<C-v>jlpgvd', 'cd efgh\nabcdkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'Vjy<C-v>jlpgvd', 'cd efgh\nkl mnop\n\n\nqrst', 'normal', [2, 0]],
    [P, 'yiwvjpgv', 'abcdjkl mnop\nqrst', 'visual', [0, 3]],
    [P, 'yiwvjpgvd', 'jkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'yiwvjPgv', 'abcdjkl mnop\nqrst', 'visual', [0, 3]],
    [P, 'jV"qpgv', 'abcd efgh\nqrst', 'visual-line', [1, 0]],
    [P, 'jV"qpgvo', 'abcd efgh\nqrst', 'visual-line', [1, 0]],
    [P, 'j<C-v>jl"qpgvo', 'abcd efgh\nkl mnop\nst', 'visual-block', [1, 0]],
    [P, 'j<C-v>jl"qp', 'abcd efgh\nkl mnop\nst', 'normal', [1, 0]],
    [P, '<C-v>jlyjVpgvo', 'abcd efgh\nab\nij\nqrst', 'visual-line', [1, 0]],
    [P, '<C-v>jlyjVpgv', 'abcd efgh\nab\nij\nqrst', 'visual-line', [2, 1]],
    [P, 'vjyjjVpgvo', 'abcd efgh\nijkl mnop\nabcd efgh\ni', 'visual-line', [2, 0]],
    [P, 'vjyjjVp', 'abcd efgh\nijkl mnop\nabcd efgh\ni', 'normal', [2, 0]],
    [P, 'vjyjjVpgv', 'abcd efgh\nijkl mnop\nabcd efgh\ni', 'visual-line', [3, 0]],
    [P, 'vjyjVPu<C-r>gvd', 'abcd efgh\nqrst', 'normal', [1, 0]],
    [P, 'Vjdugv', 'abcd efgh\nijkl mnop\nqrst', 'visual-line', [1, 0]],
    [P, 'Vjdu<C-r>gv', 'qrst', 'visual-line', [0, 0]],
    [P, 'Vjdu<C-r>gvd', '', 'normal', [0, 0]],
    [P, 'Vjdjugvd', 'qrst', 'normal', [0, 0]],
    [P, 'jVj<Esc>ggdd gvd', '', 'normal', [0, 0]],
    [P, 'jVj<Esc>ggddgvd', '', 'normal', [0, 0]],
    [P, 'jVj<Esc>Gddgvd', 'abcd efgh', 'normal', [0, 0]],
    [P, 'vjjd.gv', 'st', 'visual', [0, 0]],
    [P, 'Vjd.gvd', '', 'normal', [0, 0]],
    [P, 'Vj>gvd', 'qrst', 'normal', [0, 0]],
    [P, 'vjd:<Esc>gv', 'jkl mnop\nqrst', 'visual', [0, 0]],
    [P, 'Vj<Esc>:\'<,\'>d<CR>gvd', '', 'normal', [0, 0]],
    [P, 'yyVGp', 'abcd efgh', 'normal', [0, 0]],
    [P, 'VjyVGp', 'abcd efgh\nijkl mnop', 'normal', [0, 0]],
    [P, 'yiwVGp', 'abcd', 'normal', [0, 0]],
    [P, 'wV"_dgvgvy', 'ijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'wV"_dgv', 'ijkl mnop\nqrst', 'visual-line', [0, 5]],
    [P, 'wV"_dgvgv', 'ijkl mnop\nqrst', 'visual-line', [0, 5]],
    [P, 'wVdgv', 'ijkl mnop\nqrst', 'visual-line', [0, 5]],
    [P, 'wVd', 'ijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'qagvxq@a', 'bcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'qagvxq2@a', 'bcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'wVy', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'wVjy', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'jwVky', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'wvlY', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'jwvkY', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'wvjY', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'wvhhY', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'wVhhy', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'jwVkhhy', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 3]],
    [P, 'wV<Esc>jgvy', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'jwVk<Esc>ggjgvy', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'yyggVGp', 'abcd efgh', 'normal', [0, 0]],
    [P, 'ggVGyGpggVGp', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'yiwggVGp', 'abcd', 'normal', [0, 0]],
    [P, 'yiwggVGP', 'abcd', 'normal', [0, 0]],
    [P, 'VGyVGpu', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'jVjdkPgv', 'ijkl mnop\nqrst\nabcd efgh', 'normal', [0, 0]],
    [P, 'vl<Esc>:\'<,\'>s/a/X/<CR>gvd', 'cd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'Vjd:\'<,\'>d<CR>', '', 'normal', [0, 0]],
  ];
  // De la revisión (Loop 117), también de `loop.py vim --casos`: `"_p` en visual pone un texto vacío sin fallar (con `V`,
  // una línea vacía), un bloque con un registro vacío falla y corta la macro, `p` con un registro por líneas sobre un
  // bloque las pone debajo de la fila del cursor, `p` que deja el texto igual igual es un paso de deshacer, y la cuenta
  // de `p` en visual pone varias copias.
  const review: Row[] = [
    [P, 'qavl"_p0jq2@a', 'cd efgh\nkl mnop\nst', 'normal', [2, 0]],
    [R, 'qavl"_p0jq2@a', 'cd efgh\nkl mnop\n12 3456\nqrst', 'normal', [3, 0]],
    [R, 'yiwj0Vj"_p', 'abcd efgh\n\nqrst', 'normal', [1, 0]],
    [P, 'qa<C-v>"qp0jq2@a', 'bcd efgh\njkl mnop\nqrst', 'normal', [1, 0]],
    [R, 'qa<C-v>"qp0jq2@a', 'bcd efgh\njkl mnop\nyz12 3456\nqrst', 'normal', [1, 0]],
    [P, 'vl"_p', 'cd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'vl"_pgv', 'cd efgh\nijkl mnop\nqrst', 'visual', [0, 0]],
    [P, 'V"_p', '\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'V"_pgvd', 'ijkl mnop\nqrst', 'normal', [0, 0]],
    [P, '<C-v>j"_p', 'bcd efgh\njkl mnop\nqrst', 'normal', [0, 0]],
    [P, '<C-v>j"_pgv', 'bcd efgh\njkl mnop\nqrst', 'visual-block', [0, 0]],
    [P, 'qa<C-v>j"_p0jq@a', 'bcd efgh\nkl mnop\nrst', 'normal', [2, 0]],
    [P, 'vl"_P', 'cd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [R, 'jV"_pu', 'abcd efgh\nijkl mnop\nyz12 3456\nqrst', 'normal', [1, 0]],
    [P, 'yyjj<C-v>kp', 'abcd efgh\njkl mnop\nabcd efgh\nrst', 'normal', [2, 0]],
    [P, 'yyG$<C-v>jlP', 'abcd efgh\nijkl mnop\nqrs\nabcd efgh', 'normal', [3, 0]],
    [R, 'yyG$<C-v>klP', 'abcd efgh\nijkl mnop\nyz1\nabcd efgh\nqrs', 'normal', [3, 0]],
    [P, 'yyjjll<C-v>j$P', 'abcd efgh\nijkl mnop\nqr\nabcd efgh', 'normal', [3, 0]],
    [P, 'yyjj$<C-v>kP', 'abcd efgh\nijk\nabcd efgh\nqrs', 'normal', [2, 0]],
    [R, 'yyjj<C-v>kp', 'abcd efgh\njkl mnop\nabcd efgh\nz12 3456\nqrst', 'normal', [2, 0]],
    [R, 'yyj<C-v>jp', 'abcd efgh\njkl mnop\nz12 3456\nabcd efgh\nqrst', 'normal', [3, 0]],
    [R, 'yyj<C-v>jP', 'abcd efgh\nabcd efgh\njkl mnop\nz12 3456\nqrst', 'normal', [1, 0]],
    [R, 'yyjj<C-v>kP', 'abcd efgh\nabcd efgh\njkl mnop\nz12 3456\nqrst', 'normal', [1, 0]],
    [R, 'yyj$<C-v>jP', 'abcd efgh\nijkl mno\nabcd efgh\nyz12 345\nqrst', 'normal', [2, 0]],
    [R, 'yyjj$<C-v>kp', 'abcd efgh\nijkl mno\nabcd efgh\nyz12 345\nqrst', 'normal', [2, 0]],
    [P, 'yywVpugv', 'abcd efgh\nijkl mnop\nqrst', 'visual-line', [0, 5]],
    [P, 'VjywVjPugv', 'abcd efgh\nijkl mnop\nqrst', 'visual-line', [1, 5]],
    [P, 'VjyjwVkPu', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'yiwvlpvlpugv', 'abcdcd efgh\nijkl mnop\nqrst', 'visual', [0, 4]],
    [P, 'yiwwviwpu', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 5]],
    [P, 'yiwviwpu', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'yiwviwpugv', 'abcd efgh\nijkl mnop\nqrst', 'visual', [0, 3]],
    [P, 'yiwjjvl2p', 'abcd efgh\nijkl mnop\nabcdabcdst', 'normal', [2, 7]],
    [P, 'yiwjjVl2p', 'abcd efgh\nijkl mnop\nabcd\nabcd', 'normal', [2, 0]],
    [P, 'yiwjj<C-v>l2p', 'abcd efgh\nijkl mnop\nabcdabcdst', 'normal', [2, 7]],
    [P, 'yyjjV2p', 'abcd efgh\nijkl mnop\nabcd efgh\nabcd efgh', 'normal', [2, 0]],
    [P, 'yyjjvl2p', 'abcd efgh\nijkl mnop\n\nabcd efgh\nabcd efgh\nst', 'normal', [3, 0]],
    [P, 'yiwvl3P', 'abcdabcdabcdcd efgh\nijkl mnop\nqrst', 'normal', [0, 11]],
    [P, 'yiw<C-v>jl2p', 'abcdabcdcd efgh\nabcdabcdkl mnop\nqrst', 'normal', [0, 7]],
    [P, 'yiwvl2pu', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'yiwvl2p.', 'abcdabcd efgh\nijkl mnop\nqrst', 'normal', [0, 7]],
    [P, 'yiwjv$p', 'abcd efgh\nabcdqrst', 'normal', [1, 3]],
    [P, 'yiwjv$d.', 'abcd efgh\n', 'normal', [1, 0]],
    [P, 'qa"_p0jq2@a', 'abcd efgh\nijkl mnop\nqrst', 'normal', [2, 0]],
    [P, '"_p', 'abcd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'vl"_pgvd', 'd efgh\nijkl mnop\nqrst', 'normal', [0, 0]],
    [P, 'yiwjj<C-v>lP', 'abcd efgh\nijkl mnop\nabcdst', 'normal', [2, 3]],
    [P, 'yiwjj<C-v>l"_p', 'abcd efgh\nijkl mnop\nst', 'normal', [2, 0]],
    [P, 'qa<C-v>j"_p0jq@a', 'bcd efgh\nkl mnop\nrst', 'normal', [2, 0]],
    [P, 'yiwvl2pgv', 'abcdabcdcd efgh\nijkl mnop\nqrst', 'visual', [0, 7]],
    [P, 'yyjjV2pgv', 'abcd efgh\nijkl mnop\nabcd efgh\nabcd efgh', 'visual-line', [3, 8]],
    [P, 'yyjjvl2pgvd', 'abcd efgh\nijkl mnop\n\n\nst', 'normal', [3, 0]],
  ];
  it.each([...reselect, ...put, ...review])('%j con %s', (text, keys, expected, mode, cursor, from) => {
    const v = run(text, keys, from);
    expect({ text: v.text, mode: v.mode, cursor: v.cursor }).toEqual({ text: expected, mode, cursor });
  });

  it('`gv` sin una selección anterior falla y corta la macro, como en Vim', () => {
    const v = run(P, 'gvd');
    expect(v.text).toBe(P);
    expect(v.pendingKeys).toEqual(['d']);
    expect(run(P, 'qagvxq@a').text).toBe('bcd efgh\nijkl mnop\nqrst');
  });
});

describe('registros numerados y "-', () => {
  const L = 'uno\ndos\ntres\ncuatro\ncinco';
  const W = 'uno dos tres\ncuatro cinco\nseis';
  const S = 'uno. dos. tres';
  const A = 'a(b)c';
  const D = Array.from({ length: 11 }, (_, i) => String(i + 1)).join('\n');
  type Row = [string, string, string, string, Pos];
  // Cada fila salió de `loop.py vim --casos` (Vim 9 de verdad, Loop 118). Un borrado por líneas, de más de una línea o
  // con `%`, `{`, `}`, una búsqueda o una marca corre `"1`…`"8` y va a `"1`; uno en una sola línea sin registro
  // nombrado va a `"-`. `y` no los toca, `"_` tampoco, y `.` después de `"1p` pone `"2`.
  const rows: Row[] = [
    [L, 'dddd"1p', 'tres\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dddd"2p', 'tres\nuno\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dddd"1p"2p', 'tres\ndos\nuno\ncuatro\ncinco', 'normal', [2, 0]],
    [L, 'dddd"3p', 'tres\ncuatro\ncinco', 'normal', [0, 0]],
    [L, 'dddd"1P', 'dos\ntres\ncuatro\ncinco', 'normal', [0, 0]],
    [L, 'dddd"2P', 'uno\ntres\ncuatro\ncinco', 'normal', [0, 0]],
    [L, '3dd"1p', 'cuatro\nuno\ndos\ntres\ncinco', 'normal', [1, 0]],
    [L, 'djdd"2p', 'cuatro\nuno\ndos\ncinco', 'normal', [1, 0]],
    [L, 'dd.p"2p', 'tres\ndos\nuno\ncuatro\ncinco', 'normal', [2, 0]],
    [L, 'dd.p', 'tres\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'ddp', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, ':2d<CR>"1p', 'uno\ntres\ndos\ncuatro\ncinco', 'normal', [2, 0]],
    [L, ':2,3d<CR>dd"2p', 'uno\ncinco\ndos\ntres', 'normal', [2, 0]],
    [L, '"_dd"1p', 'dos\ntres\ncuatro\ncinco', 'normal', [0, 0]],
    [L, 'dd"_dd"1p', 'tres\nuno\ncuatro\ncinco', 'normal', [1, 0]],
    [L, '"add"1p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, '"add"ap"1p', 'dos\nuno\nuno\ntres\ncuatro\ncinco', 'normal', [2, 0]],
    [L, 'yyjdd"1p', 'uno\ntres\ndos\ncuatro\ncinco', 'normal', [2, 0]],
    [L, 'yy"1p', 'uno\ndos\ntres\ncuatro\ncinco', 'normal', [0, 0]],
    [L, '"1dd"1p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, '"1dd"2p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dd"1dd"1p', 'tres\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dd"1dd"2p', 'tres\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, '"-dd"-p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, '"-dd"1p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'ccX<Esc>"1p', 'X\nuno\ndos\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'SX<Esc>"1p', 'X\nuno\ndos\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'Vd"1p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'Vjd"1p', 'tres\nuno\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'Vjd"-p', 'tres\ncuatro\ncinco', 'normal', [0, 0]],
    [L, '"ayyj"Add"1p', 'uno\ntres\ndos\ncuatro\ncinco', 'normal', [2, 0]],
    [L, '"ayyj"Addp', 'uno\ntres\nuno\ndos\ncuatro\ncinco', 'normal', [2, 0]],
    [L, '"ayyj"Add"ap', 'uno\ntres\nuno\ndos\ncuatro\ncinco', 'normal', [2, 0]],
    [L, 'ddddddG"1pu.u.', 'cuatro\ncinco\nuno', 'normal', [2, 0]],
    [L, 'ddddddG"1p..', 'cuatro\ncinco\ntres\ndos\nuno', 'normal', [4, 0]],
    [L, 'ddddddG"1p...', 'cuatro\ncinco\ntres\ndos\nuno', 'normal', [4, 0]],
    [L, 'ddddddG"2p.', 'cuatro\ncinco\ndos\nuno', 'normal', [3, 0]],
    [L, 'ddddddG"1Pu.', 'cuatro\ndos\ncinco', 'normal', [1, 0]],
    [L, 'dddd"1dd.', 'cinco', 'normal', [0, 0]],
    [L, 'dddd"1dd..p', '\ncinco', 'normal', [1, 0]],
    [L, 'yyjVp"1p', 'uno\nuno\ndos\ntres\ncuatro\ncinco', 'normal', [2, 0]],
    [L, 'yyjVp"-p', 'uno\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'yyjVpp', 'uno\nuno\ndos\ntres\ncuatro\ncinco', 'normal', [2, 0]],
    [W, 'dw"-p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'dw"1p', 'dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'x"-p', 'nuo dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [W, 'xx"-p', 'on dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [W, 'X', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'lX"-p', 'nuo dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [W, 'D"-p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, 'C<Esc>"-p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, 'cwX<Esc>"-p', 'Xuno dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [W, 'sX<Esc>"-p', 'Xuno dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [W, 'dd"-p', 'cuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'dwdd"-p', 'cuno uatro cinco\nseis', 'normal', [0, 4]],
    [W, 'dwdd"1p', 'cuatro cinco\ndos tres\nseis', 'normal', [1, 0]],
    [W, '"adw"-p', 'dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, '"adw"1p', 'dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'dwjdd"-p', 'dos tres\nsuno eis', 'normal', [1, 4]],
    [W, 'v$d"-p', 'cuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'vjd"1p', 'uuno dos tres\ncatro cinco\nseis', 'normal', [0, 1]],
    [W, 'vjd"-p', 'uatro cinco\nseis', 'normal', [0, 0]],
    [W, 'vld"-p', 'oun dos tres\ncuatro cinco\nseis', 'normal', [0, 2]],
    [W, 'vld"1p', 'o dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, '<C-v>jd"1p', 'nuo dos tres\nucatro cinco\nseis', 'normal', [0, 1]],
    [W, '<C-v>jd"-p', 'no dos tres\nuatro cinco\nseis', 'normal', [0, 0]],
    [W, '<C-v>ld"-p', 'oun dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [W, '<C-v>ld"1p', 'o dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'd/dos<CR>"1p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'd/dos<CR>"-p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'dj"-p', 'seis', 'normal', [0, 0]],
    [W, 'wdiw"-p', 'uno  dostres\ncuatro cinco\nseis', 'normal', [0, 7]],
    [W, 'w"Adw"-p', 'uno tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'yiwjviwp"-p', 'uno dos tres\nunocuatro cinco\nseis', 'normal', [1, 8]],
    [W, 'yiwjviwp"1p', 'uno dos tres\nuno cinco\nseis', 'normal', [1, 2]],
    [W, 'yiwjviwpp', 'uno dos tres\nunocuatro cinco\nseis', 'normal', [1, 8]],
    [W, 'yiwjviwP"-p', 'uno dos tres\nuno cinco\nseis', 'normal', [1, 2]],
    [W, 'dwi<C-r>-<Esc>', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [W, 'ddi<C-r>1<Esc>', 'uno dos tres\ncuatro cinco\nseis', 'normal', [1, 0]],
    [W, 'dwdd0i<C-r>1<C-r>-<Esc>', 'dos tres\nuno cuatro cinco\nseis', 'normal', [1, 3]],
    [W, 'dw..j"-p', '\nctresuatro cinco\nseis', 'normal', [1, 4]],
    [W, 'dwu"-p', 'uuno no dos tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'dw"-P', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [W, 'dw2"-p', 'duno uno os tres\ncuatro cinco\nseis', 'normal', [0, 8]],
    [W, '"-yiw"-p', 'uunono dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [W, '"-yiwp', 'uunono dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [W, '"1yiw"1p', 'uunono dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [W, '"1yiw"2p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'yiw"0p', 'uunono dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [W, 'd$"-p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, 'J"-p', 'uno dos tres cuatro cinco\nseis', 'normal', [0, 12]],
    [W, 'd2w"-p', 'tuno dos res\ncuatro cinco\nseis', 'normal', [0, 8]],
    [W, 'wd2e"-p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 11]],
    [S, 'd}"1p', 'uno. dos. tres', 'normal', [0, 13]],
    [S, 'd}"-p', 'uno. dos. tres', 'normal', [0, 13]],
    [A, 'ld%"1p', 'ac(b)', 'normal', [0, 4]],
    [A, 'ld%"-p', 'ac(b)', 'normal', [0, 4]],
    [A, 'ld%"1pu"-p', 'ac(b)', 'normal', [0, 4]],
    [W, '/dos<CR>0dn"1p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, '/dos<CR>0dn"-p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'w*0dN"1p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'ma$d`a"1p', 'suno dos tre\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, 'ma$d`a"-p', 'suno dos tre\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, "jmakd'a\"1p", 'seis\nuno dos tres\ncuatro cinco', 'normal', [1, 0]],
    [D, 'dddddddddddddddddddd"9p', '11\n2', 'normal', [1, 0]],
    [D, 'dddddddddddddddddddd"1p', '11\n10', 'normal', [1, 0]],
    [D, 'dddddddddddddddddddd"8p', '11\n3', 'normal', [1, 0]],
    [D, 'dddddddddddddddddd"9p.', '10\n1\n1\n11', 'normal', [2, 0]],
    [D, 'ddddddddddddddddddG"8p.', '10\n11\n2\n1', 'normal', [3, 0]],
    [D, 'ddddddddddddddddddG"8p..', '10\n11\n2\n1\n1', 'normal', [4, 0]],
    [W, '""dw"-p', 'dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, '""dw"1p', 'dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'w"_dw"-p', 'uno tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'jmak$d`a"1p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, 'lmawd`a"1p', 'udno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'dfs"-p', ' uno dostres\ncuatro cinco\nseis', 'normal', [0, 7]],
    [W, 'dfs"1p', ' tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'dtd"-p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'd0"-p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'wd0"-p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'wdb"-p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'dj"1p', 'seis\nuno dos tres\ncuatro cinco', 'normal', [1, 0]],
    [L, 'dddd:2d<CR>"3p', 'tres\ncinco\nuno', 'normal', [2, 0]],
    [L, 'dd"1dd.p', 'cuatro\ntres\ncinco', 'normal', [1, 0]],
    [L, 'dd"1dd."3p', 'cuatro\ntres\ncinco', 'normal', [1, 0]],
    [L, 'dd"1dd."2p', 'cuatro\ndos\ncinco', 'normal', [1, 0]],
    [L, 'dddd"1yy"1p', 'tres\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dddd"1yy"2p', 'tres\nuno\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dd"0p', 'dos\ntres\ncuatro\ncinco', 'normal', [0, 0]],
    [L, 'yydd"0p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'ddjVj"1p"1p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [2, 0]],
    [L, 'ddjVj"1p"2p', 'dos\nuno\nuno\ncinco', 'normal', [2, 0]],
    [W, 'dwwviw"-p"-p', 'dos uno tres\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, 'dwwviw"-pp', 'dos uno tres\ncuatro cinco\nseis', 'normal', [0, 11]],
    [W, 'dwjdd"1pu.', 'dos tres\nseis', 'normal', [1, 0]],
    [W, 'dw"-p.', 'duno uno os tres\ncuatro cinco\nseis', 'normal', [0, 8]],
    [W, 'dw"-pu.', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [L, 'dd"1yyjdd"2p', 'dos\ncuatro\ndos\ncinco', 'normal', [2, 0]],
    [L, 'ddjJ"1p', 'dos\ntres cuatro\nuno\ncinco', 'normal', [2, 0]],
    [W, 'dwr"-p', '"uno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'x~"-p', 'Nou dos tres\ncuatro cinco\nseis', 'normal', [0, 2]],
    [L, 'dddd2"1p', 'tres\ndos\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dddd"1p2.', 'tres\ndos\nuno\nuno\ncuatro\ncinco', 'normal', [2, 0]],
    [W, 'i<C-w><Esc>"-p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [L, 'dd:normal "1p<CR>', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'qaddq@a"1p"2p', 'tres\ndos\nuno\ncuatro\ncinco', 'normal', [2, 0]],
    [W, 'dwqa"-pq@a', 'duno uno os tres\ncuatro cinco\nseis', 'normal', [0, 8]],
    [W, 'd2l"-p', 'oun dos tres\ncuatro cinco\nseis', 'normal', [0, 2]],
    [W, 'dw:s/tres/X/<CR>"-p', 'duno os X\ncuatro cinco\nseis', 'normal', [0, 4]],
    [L, 'dd"1p"Add"ap', 'dos\ntres\nuno\ncuatro\ncinco', 'normal', [2, 0]],
    [L, '"Add"1p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dd"1dd"1p', 'tres\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [W, 'dW"-p', 'duno os tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [W, 'gUiw"-p', 'UNO dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [W, 'dw"-yy"-p', 'dos tres\ndos tres\ncuatro cinco\nseis', 'normal', [1, 0]],
    [W, 'yiwdw"-pP', 'dunouno  os tres\ncuatro cinco\nseis', 'normal', [0, 7]],
    [L, 'ddyy"1p', 'dos\nuno\ntres\ncuatro\ncinco', 'normal', [1, 0]],
    [W, 'vjd"-p', 'uatro cinco\nseis', 'normal', [0, 0]],
    [W, 'vjc<Esc>"1p', 'uuno dos tres\ncatro cinco\nseis', 'normal', [0, 1]],
    [W, 'vjc<Esc>"-p', 'uatro cinco\nseis', 'normal', [0, 0]],
    [W, '<C-v>jc<Esc>"1p', 'nuo dos tres\nucatro cinco\nseis', 'normal', [0, 1]],
    [W, '<C-v>lc<Esc>"-p', 'oun dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    // `:g/patrón/d` borra cada línea como un `:d`: corre los registros numerados una vez por línea.
    [L, ':g/o/d<CR>p', 'tres\ncinco', 'normal', [1, 0]],
    [L, ':g/o/d<CR>"1p', 'tres\ncinco', 'normal', [1, 0]],
    [L, ':g/o/d<CR>"2p', 'tres\ncuatro', 'normal', [1, 0]],
    [L, ':g/o/d<CR>"3p', 'tres\ndos', 'normal', [1, 0]],
    [L, ':g/o/d<CR>"4p', 'tres\nuno', 'normal', [1, 0]],
    [L, ':g/o/d<CR>"-p', 'tres', 'normal', [0, 0]],
    [L, ':v/o/d<CR>"1p', 'uno\ndos\ncuatro\ntres\ncinco', 'normal', [3, 0]],
    [L, ':v/o/d<CR>"2p', 'uno\ndos\ncuatro\ncinco', 'normal', [2, 0]],
    [L, ':g/o/delete<CR>"2P', 'cuatro\ntres', 'normal', [0, 0]],
    [L, ':2,4g/o/d<CR>"1p', 'uno\ntres\ncinco\ncuatro', 'normal', [3, 0]],
    [L, ':g/./d<CR>"1p', '\ncinco', 'normal', [1, 0]],
    [L, ':g/./d<CR>"5p', '\nuno', 'normal', [1, 0]],
    [L, 'dd:g/o/d<CR>"4p', 'tres\nuno', 'normal', [1, 0]],
    [L, 'dd:g/o/d<CR>"5p', 'tres', 'normal', [0, 0]],
    // Y deja el cursor donde lo deja el último `:d`.
    ['a1\nb\na2\nc\nd', 'Gk:g/a/d<CR>', 'b\nc\nd', 'normal', [1, 0]],
    ['a1\nb\na2\nc\nd', ':g/a/d<CR>', 'b\nc\nd', 'normal', [1, 0]],
    ['x\na\n  y\na', ':g/a/d<CR>', 'x\n  y', 'normal', [1, 2]],
    ['b\na\n  y\nc\na\nz', ':g/a/d<CR>', 'b\n  y\nc\nz', 'normal', [3, 0]],
    ['a\nb\nc', ':v/b/d<CR>', 'b', 'normal', [0, 0]],
    ['  a\nb\n  c\nd', ':g/b\\|d/d<CR>', '  a\n  c', 'normal', [1, 2]],
  ];
  it.each(rows)('%j con %s', (text, keys, expected, mode, cursor) => {
    const v = run(text, keys);
    expect({ text: v.text, mode: v.mode, cursor: v.cursor }).toEqual({ text: expected, mode, cursor });
  });
});

describe('línea de comandos', () => {
  it(':s en la línea, con g y en todo el archivo', () => {
    expect(run('a a\na a', ':s/a/b/<CR>').text).toBe('b a\na a');
    expect(run('a a\na a', ':s/a/b/g<CR>').text).toBe('b b\na a');
    expect(run('a a\na a', ':%s/a/b/g<CR>').text).toBe('b b\nb b');
    expect(run('a\na\na', ':2,3s/a/b/<CR>').text).toBe('a\nb\nb');
  });

  it(':s con grupos, &, \\< \\> e ignorar mayúsculas', () => {
    expect(run('foo bar', ':s/\\(\\w\\+\\) \\(\\w\\+\\)/\\2 \\1/<CR>').text).toBe('bar foo');
    expect(run('uno', ':s/uno/[&]/<CR>').text).toBe('[uno]');
    expect(run('cat catalog', ':s/\\<cat\\>/dog/g<CR>').text).toBe('dog catalog');
    expect(run('Hola HOLA', ':s/hola/x/gi<CR>').text).toBe('x x');
    expect(run('a(b)', ':s/(b)/c/<CR>').text).toBe('ac');
  });

  it(':s que no encuentra nada avisa y no cambia el historial', () => {
    const v = run('hola', ':s/x/y/<CR>');
    expect(v.text).toBe('hola');
    expect(v.message).toMatch(/no encontrado/);
  });

  it('una cuenta antes de : abre un rango desde el cursor, y una línea que no existe falla (#199)', () => {
    // Lo esperado sale de `loop.py vim`: `3:` abre `:.,.+2`; con un comando, una línea pasada del final da E16.
    expect(run('uno\ndos\ntres', '3:').cmdline).toBe(':.,.+2');
    expect(run('uno\ndos\ntres', '1:').cmdline).toBe(':.');
    const cases: [string, string, Pos][] = [
      ['2:s/o/0/<CR>', 'un0\nd0s\ntres', [1, 0]],
      ['2:normal Ax<CR>', 'unox\ndosx\ntres', [1, 3]],
      ['2:d<CR>.', 'tres', [0, 0]],
      ['qa2:d<CR>q@a', 'tres', [0, 0]],
      ['G2:d<CR>', 'uno\ndos\ntres', [2, 0]],
      ['j5:d<CR>', 'uno\ndos\ntres', [1, 0]],
      [':5d<CR>', 'uno\ndos\ntres', [0, 0]],
      [':1,5d<CR>', 'uno\ndos\ntres', [0, 0]],
      [':2,9s/o/0/<CR>', 'uno\ndos\ntres', [0, 0]],
      [':1,9g/o/d<CR>', 'uno\ndos\ntres', [0, 0]],
      ['j:.-5d<CR>', 'uno\ndos\ntres', [1, 0]],
      // Sin comando, la línea se recorta a la última; y la 0 vale por la 1.
      [':999<CR>', 'uno\ndos\ntres', [2, 0]],
      [':0d<CR>', 'dos\ntres', [0, 0]],
      [':.-1d<CR>', 'dos\ntres', [0, 0]],
    ];
    for (const [keys, text, cursor] of cases) {
      const v = run('uno\ndos\ntres', keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, text, cursor, 'normal']);
    }
  });

  it(':N salta a la línea N', () => {
    expect(run('a\nb\n  c', ':3<CR>').cursor).toEqual([2, 2]);
    expect(run('a\nb\nc', ':$<CR>').cursor).toEqual([2, 0]);
  });

  it(':g y :v borran por patrón', () => {
    expect(run('// x\na\n// y\nb', ':g/^\\/\\//d<CR>').text).toBe('a\nb');
    expect(run('// x\na\n// y\nb', ':v/^\\/\\//d<CR>').text).toBe('// x\n// y');
    expect(run('a1\nb\na2', ':g/a/s/a/z/<CR>').text).toBe('z1\nb\nz2');
  });

  it(':g corre su comando de arriba hacia abajo y sigue a las líneas aunque se muevan', () => {
    expect(run('TODO a\nx\nTODO b\ny', ':g/TODO/normal "Ayy<CR>G"ap', [3, 0]).text).toBe('TODO a\nx\nTODO b\ny\nTODO a\nTODO b');
    expect(run('a\nb\na', ':g/a/normal o-<CR>').text).toBe('a\n-\nb\na\n-');
    expect(run('x1\nx2\ny', ':g/^x/normal dd<CR>').text).toBe('y');
  });

  it(':g sigue a cada línea marcada aunque otra se borre: la que cambia conserva su marca y la borrada la pierde (#199)', () => {
    // Lo esperado sale de `loop.py vim`: Vim marca las líneas antes de correr el comando, y en cada vuelta toma la
    // primera marcada que siga en el buffer. Una línea que se cambia (`x`, `A`) sigue marcada; una que se borra, no.
    const L = 'uno\ndos\ntres\ncuatro\ncinco\nseis\nsiete\nocho nueve';
    const cases: [string, string, Pos][] = [
      [':g/./normal 2ddx<CR>', '', [0, 0]],
      [':g/./normal ddx<CR>', '', [0, 0]],
      [':g/./normal 3ddAx<CR>', 'x', [0, 0]],
      [':g/./normal ddp<CR>', L, [7, 0]],
      [':g/./normal ggdd<CR>', '', [0, 0]],
      [':g/./normal Jx<CR>', 'unodos\ntrescuatro\ncincoseis\nsieteocho nueve', [3, 5]],
      [':g/o/normal dj<CR>', 'tres\nseis\nsiete\nocho nueve', [3, 0]],
      [':g/./normal jdd<CR>', 'uno\ntres\ncinco\nsiete', [3, 0]],
      [':g/./normal dwx<CR>', '\n\n\n\n\n\n\nueve', [7, 0]],
    ];
    // Con un deshacer adentro, el arreglo se reemplaza: las marcas que quedan se buscan desde las filas de antes.
    for (const keys of [':g/x/normal ddu<CR>', ':g/x/normal ddpu<CR>', ':g/x/normal xu<CR>']) {
      const v = run('ax\nb\ncx\nd\nex', keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, 'ax\nb\ncx\nd\nex', [4, 0]]);
    }
    for (const [keys, text, cursor] of cases) {
      const v = run(L, keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, text, cursor]);
    }
  });

  it('un :g dentro de otro mira solo la línea del cursor, como ex_global con global_busy (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Vim no recorre el texto otra vez: corre el comando en la línea donde está el
    // `:g` de afuera, si calza, y con un rango que no sea el texto entero da E147 y corta el de afuera. Antes, el de
    // adentro recorría todo en cada vuelta: `:v/x/d|g/e/t$` copiaba «ef» decenas de veces y con `@:` no terminaba.
    const T = 'x y\n  c\n\nb\nef\na';
    const L = 'uno\ndos\ntres\ncuatro\ncinco\nseis';
    const cases: [string, string, string, Pos][] = [
      [T, '3G:v/x/d|g/e/t$<CR>', 'x y\nef\nef', [2, 0]],
      [T, '1G:g/./2,3g/e/s/e/E/<CR>', T, [0, 0]],
      [T, '1G:g/e/2,3g/e/s/e/E/<CR>', T, [4, 0]],
      [T, '1G:g/e/%g/e/s/e/E/<CR>', 'x y\n  c\n\nb\nEf\na', [4, 0]],
      [T, '1G:g/e/1,$g/e/s/e/E/<CR>', 'x y\n  c\n\nb\nEf\na', [4, 0]],
      [T, '1G:g/e/g!/b/s/^/Q/<CR>', 'x y\n  c\n\nb\nQef\na', [4, 0]],
      // Lo que sigue al `|` es del `:g` de adentro: si la línea no calza, tampoco corre.
      [T, '1G:g/e/v/e/s/^/Q/|s/$/W/<CR>', T, [4, 0]],
      [T, '1G:g/e/g/e/<CR>', T, [4, 0]],
      [T, '1G:g/e/g/e/d<CR>', 'x y\n  c\n\nb\na', [4, 0]],
      [L, ':g/o/g/s/d<CR>', 'uno\ntres\ncuatro\ncinco\nseis', [3, 0]],
      [L, ':g/o/s/o/0/|g/u/t0<CR>', 'cuatr0\nun0\nun0\nd0s\ntres\ncuatr0\ncinc0\nseis', [6, 0]],
      [L, ':g/./g/c/m0<CR>', 'cinco\ncuatro\nuno\ndos\ntres\nseis', [5, 0]],
      [L, ':v/z/j|g/s/s/$/!/<CR>', 'uno dos!\ntres cuatro!\ncinco seis!', [2, 0]],
      [L, ':g/e/v/c/t.<CR>u', L, [2, 0]],
      [L, ':g/i/.g/i/d<CR>', L, [4, 0]],
      [L, ':g/a/g/\\n/s/$/;/<CR>', 'uno\ndos\ntres\ncuatro;\ncinco\nseis', [3, 0]],
      // Con `@:` se repite y termina, como en Vim.
      [T, '3G:v/x/d|g/e/t$<CR>@:', 'x y\nef\nef', [2, 0]],
      [L, ':g/./d|g/./t$<CR>', 'dos\ntres\ncuatro\ncinco\nseis\ndos', [5, 0]],
      [L, ':g/s/g/s/t.<CR>@:', 'uno\ndos\ndos\ndos\ndos\ntres\ntres\ntres\ntres\ncuatro\ncinco\nseis\nseis\nseis\nseis', [14, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, want, cursor]);
    }
  });

  it('un error dentro de un :normal corta el :g que lo corre; un pitido no (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `emsg` de Vim con `global_busy`: un mensaje de error (un `:` que falla, una
    // búsqueda sin resultado, una marca que no está, un registro vacío, `*` sin palabra) corta el `:g` después de esa
    // línea, también desde un `:normal`. Un pitido (un movimiento que no puede, `@a` sin nada) solo corta las teclas
    // que siguen en esa línea. Antes, el `:g` seguía con las demás: `:g/o/norm :foo^M` terminaba en la última.
    const L = 'uno\ndos\ntres\ncuatro\ncinco\nseis';
    const X = 'unox\ndosx\ntres\ncuatrox\ncincox\nseis';
    const cases: [string, string, string, Pos][] = [
      [L, ':g/o/norm :foo<C-v><CR><CR>', L, [0, 0]],
      [L, ':g/o/norm Ax<C-v><Esc>:foo<C-v><CR>Ay<CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ':g/o/norm /zzz<C-v><CR>Ax<CR>', L, [0, 0]],
      [L, ':g/o/norm Ax<C-v><Esc>/zzz<C-v><CR><CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ":g/o/norm Ax<C-v><Esc>'a<CR>", 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ':g/o/norm Ax<C-v><Esc>ma`b<CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ':g/o/norm Ax<C-v><Esc>"Zp<CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ':g/o/norm Ax<C-v><Esc>":p<CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ':g/o/norm Ax<C-v><Esc>@:<CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ':g/o/norm Ax<C-v><Esc>:1,2g/n/s/n/N/<C-v><CR><CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      [L, ':g/o/norm Ax<C-v><Esc>:norm :foo<C-v><C-v><C-v><CR><C-v><CR><CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      ['uno\n\ndos\ntres\ncuatro', ':g/^/norm Ax<C-v><Esc>j*<CR>', 'unox\n\ndos\ntres\ncuatro', [1, 0]],
      // Un pitido o un `:s` sin el patrón (dentro de un `:g` no avisa) no lo cortan.
      [L, ':g/o/norm 10lAx<CR>', X, [4, 5]],
      [L, ':g/o/norm Ax<C-v><Esc>:s/zzz/q/<C-v><CR><CR>', X, [4, 5]],
      [L, ':g/o/norm Ax<C-v><Esc>"Zyy<CR>', X, [4, 5]],
      [L, ':g/o/norm Ax<C-v><Esc>n<CR>', X, [0, 2]],
      // Fuera de un `:g`, el error corta solo lo que sigue en su línea, como antes.
      [L, ':%norm /zzz<C-v><CR>Ax<CR>', L, [5, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, want, cursor]);
    }
  });

  it('ZZ es un error (E32, sin nombre de archivo): corta la macro, el :normal y el :g; otra tecla tras Z suena (#207)', () => {
    // Lo esperado sale de `loop.py vim`. El texto del ejercicio es un buffer cambiado y sin nombre: `ZZ` es `:x`, que da
    // E32. Como todo `emsg`, corta lo que sigue en la macro o el `:normal` y, dentro de un `:g`, el `:g`. Tecleado, lo
    // que sigue corre. `Z` con otra tecla que no sea `Z` ni `Q` solo suena: corta la macro, pero no el `:g`. Antes,
    // `ZZ` solo dejaba un mensaje y todo seguía: `:g/o/norm ZZ` terminaba en la última línea con «o».
    const L = 'uno\ndos\ntres\ncuatro\ncinco\nseis';
    const cases: [string, string, string, Pos][] = [
      [L, 'ZZj', L, [1, 0]],
      [L, '2ZZj', L, [1, 0]],
      [L, 'qaZZjq2@a', L, [1, 0]],
      [L, 'qajZZjq@a', L, [3, 0]],
      [L, 'qaZxjq@a', L, [1, 0]],
      [L, ':norm ZZx<CR>', L, [0, 0]],
      [L, ':norm xZZx<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [L, ':2,4norm xZZx<CR>', 'uno\nos\nres\nuatro\ncinco\nseis', [3, 0]],
      [L, ':g/o/norm ZZ<CR>', L, [0, 0]],
      [L, ':g/s/norm ZZ<CR>', L, [1, 0]],
      [L, ':g/o/norm 3ZZ<CR>', L, [0, 0]],
      [L, ':g/o/norm "aZZ<CR>', L, [0, 0]],
      [L, ':g/o/norm xZZx<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [L, ':g/o/s/o/0/|norm ZZ<CR>', 'un0\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [L, 'qaZZjq:g/o/norm @a<CR>', L, [0, 0]],
      [L, ':g/o/norm ZZ<CR>@:', L, [0, 0]],
      [L, ':g/o/norm Zx<CR>', L, [4, 0]],
      [L, 'ix<C-o>ZZy<Esc>', 'xyuno\ndos\ntres\ncuatro\ncinco\nseis', [0, 1]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, want, cursor]);
    }
  });

  it('un :normal que termina en visual deja la selección abierta; :normal y :g no piden la columna deseada (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `ex_normal` de Vim, al acabarse las teclas no se cierra la selección: lo
    // que se teclea después trabaja sobre ella, y la línea siguiente de un rango o de un `:g` empieza con ella abierta
    // (en `:g/o/norm gn` cada `gn` la estira). Solo una cuenta a medias lee el Esc que la cierra (`:2norm v2`). Los dos
    // llevan el cursor a la columna 0 de cada línea sin pedir la columna deseada: si estaba resuelta (tras `/o`, `$`, o
    // al terminar un `:normal`), `j` la busca; si un comando la dejó por recalcular, se toma de donde quedó el cursor
    // (`:%norm gnd`). Y `:normal` salta los blancos antes de las teclas, y sin teclas es un error (E471).
    const L = 'uno\ndos\ntres\ncuatro\ncinco\nseis';
    const M = 'ab cd ef\n  gh ij\nkl\n\nmn op qr\nst';
    const cases: [string, string, string, Pos, string][] = [
      [L, '/o<CR>:norm gn<CR>', L, [0, 2], 'visual'],
      [L, '/o<CR>:norm gn<CR>d', 'un\ndos\ntres\ncuatro\ncinco\nseis', [0, 1], 'normal'],
      [L, '/o<CR>:norm gn<CR>o', L, [0, 2], 'visual'],
      [L, '/o<CR>:g/o/norm gn<CR>', L, [4, 4], 'visual'],
      [L, '/o<CR>:g/o/norm gn<CR>x', 'un\nseis', [0, 1], 'normal'],
      [L, '/o<CR>:g/e/norm gN<CR>x', 'uno\ndos\ntris', [2, 2], 'normal'],
      [L, '/o<CR>:2,4norm gn<CR>x', 'uno\nd\ncinco\nseis', [1, 0], 'normal'],
      [L, '/o<CR>:norm V<CR>d', 'dos\ntres\ncuatro\ncinco\nseis', [0, 0], 'normal'],
      [L, '/o<CR>:norm v<CR>iZ<Esc>', L, [0, 2], 'normal'],
      [L, '/o<CR>:2,4norm v<CR>gv', L, [2, 0], 'visual'],
      [L, '/o<CR>:norm v/s<CR>', L, [0, 2], 'visual'],
      [L, '/o<CR>:norm v/s<CR>d', 'un\ndos\ntres\ncuatro\ncinco\nseis', [0, 1], 'normal'],
      [L, '/o<CR>:norm vfx<CR>d', 'un\ndos\ntres\ncuatro\ncinco\nseis', [0, 1], 'normal'],
      [L, ':2norm v2<CR>', L, [1, 0], 'normal'],
      [L, ':2norm v"a2<CR>', L, [1, 0], 'normal'],
      [L, ':2norm V"a<CR>', L, [1, 0], 'visual-line'],
      [L, '3l:g/o/norm vj<CR>', L, [5, 2], 'normal'],
      [L, '/o<CR>:2norm j<CR>', L, [2, 2], 'normal'],
      [L, '/o<CR>:g/o/norm j<CR>', L, [5, 2], 'normal'],
      [L, '$:2norm j<CR>', L, [2, 3], 'normal'],
      [L, '/o<CR>:g/o/norm jx<CR>', 'uno\ndo\ntes\ncuatro\ncnco\nsis', [5, 1], 'normal'],
      [M, '/o<CR>:%norm gnd<CR>k', 'ab cd ef\n  gh ij\nkl\n\nmn p qr\nst', [4, 0], 'normal'],
      [L, '3l:norm <CR>', L, [0, 2], 'normal'],
      [L, 'qa:norm <CR>jq@a', L, [1, 0], 'normal'],
      [L, '3l:g/o/norm <CR>', L, [0, 0], 'normal'],
      [L, '3l:norm  x<CR>', 'un\ndos\ntres\ncuatro\ncinco\nseis', [0, 1], 'normal'],
      [L, '3l:2norm!   x<CR>', 'uno\nos\ntres\ncuatro\ncinco\nseis', [1, 0], 'normal'],
    ];
    for (const [text, keys, want, cursor, mode] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, mode]);
    }
  });

  it(':normal no pide un blanco tras su nombre: :norm!x, :norm|x y :norma x corren sus teclas (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `find_ex_command` de Vim, el nombre termina en la primera no letra y
    // `:normal` se abrevia hasta `:norm` (`:norma` también vale, `:normaa` es E492); después del `!` y de los blancos,
    // todo es teclas, también un `|` (`:norm|x` va a la columna 0 y borra) o una cifra (`:2norm1x`).
    const L = 'uno\ndos\ntres\ncuatro\ncinco\nseis';
    const cases: [string, string, Pos][] = [
      ['3l:norm!x<CR>', 'un\ndos\ntres\ncuatro\ncinco\nseis', [0, 1]],
      ['3l:norm|x<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      ['3l:normal|x<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      ['3l:norm|x|x<CR>', 'o\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [':norma x<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [':normal!x<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [':norma!x<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [':2norm1x<CR>', 'uno\nos\ntres\ncuatro\ncinco\nseis', [1, 0]],
      [':norm$x<CR>', 'un\ndos\ntres\ncuatro\ncinco\nseis', [0, 1]],
      [':norm!A!<CR>', 'uno!\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      ['qa:norm!!x<CR>jq@a', L, [2, 0]],
      [':norm"ayyj"ap<CR>', 'uno\ndos\nuno\ntres\ncuatro\ncinco\nseis', [2, 0]],
      [':g/o/norm!x<CR>', 'no\nos\ntres\nuatro\ninco\nseis', [4, 0]],
      [':g/e/norm$x<CR>', 'uno\ndos\ntre\ncuatro\ncinco\nsei', [5, 2]],
      [':2,3norm|x<CR>', 'uno\nos\nres\ncuatro\ncinco\nseis', [2, 0]],
      [':s/u/U/|norm!x<CR>', 'no\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      [':normaa x<CR>', L, [0, 0]],
      ['qa:normaa x<CR>jq@a', L, [1, 0]],
      [':normX<CR>', L, [0, 0]],
    ];
    for (const [keys, want, cursor] of cases) {
      const v = run(L, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
  });

  it('un :g sin líneas marcadas lo dice, pero no es un error: no corta la macro ni lo que sigue (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `ex_global` de Vim avisa «Pattern not found» (o, con `:v` y `:g!`, «Pattern
    // found in every line») con `smsg`, no con `emsg`: la macro sigue, el `|` de adentro no corre y nada se mueve.
    const cases: [string, string, string, Pos][] = [
      ['a\nb\nc', 'qa:g/z/d<CR>jq@a', 'a\nb\nc', [2, 0]],
      ['a\nb\nc', 'qa:v/./d<CR>jq@a', 'a\nb\nc', [2, 0]],
      ['a\nb\nc', 'qa:g!/./d<CR>jq@a', 'a\nb\nc', [2, 0]],
      ['a\nb\nc', 'qa:g/z/s/a/x/<CR>jq@a', 'a\nb\nc', [2, 0]],
      ['a\nb\nc', 'qa:2,3g/a/d<CR>jq@a', 'a\nb\nc', [2, 0]],
      ['a\nb\nc', 'qa:g/z/<CR>jq@a', 'a\nb\nc', [2, 0]],
      ['ab\nb\nc', 'qa:g/z/norm x<CR>jxq@a', 'ab\n\n', [2, 0]],
      ['a\nb\nc\nd', 'qa:g/z/d|norm x<CR>jxq@a', 'a\n\n\nd', [2, 0]],
      ['a\nb\nc\nd', 'qa:%g/z/d<CR>jxq@a', 'a\n\n\nd', [2, 0]],
      ['a\nb\nc\nd', 'qa:g/z/d<CR>jq2@a', 'a\nb\nc\nd', [3, 0]],
      ['a\nb\nc\nd', 'qa:g/./g/z/d<CR>jxq@a', 'a\nb\nc\n', [3, 0]],
      ['a\nb\nc\nd', 'qa:g/\\(/d<CR>jxq@a', 'a\n\nc\nd', [1, 0]],
      ['a\nb\nc\nd', 'jj:g/z/d<CR>``', 'a\nb\nc\nd', [0, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
    expect(run('a\nb', ':g/z/d<CR>').message).toMatch(/Patrón no encontrado: z/);
    expect(run('a\nb', ':v/./d<CR>').message).toMatch(/El patrón está en todas las líneas: \./);
  });

  it('un :g sin patrón y sin una búsqueda anterior es E35: corta la macro y lo que sigue (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `ex_global` de Vim, con el patrón vacío y sin una búsqueda anterior, da E35 con
    // `emsg`: un error que corta la macro, el `|` de adentro y el resto de un `:normal`. Con una búsqueda anterior (la de
    // un `/`, o el patrón del `:g` de afuera) la toma, como antes.
    const cases: [string, string, string, Pos][] = [
      ['ab\ncd\nef', 'qa:g//d<CR>jq@a', 'ab\ncd\nef', [1, 0]],
      ['ab\ncd\nef', 'qa:g/<CR>jq@a', 'ab\ncd\nef', [1, 0]],
      ['ab\ncd\nef', 'qa:g//<CR>jq@a', 'ab\ncd\nef', [1, 0]],
      ['ab\ncd\nef', 'qa:v//d<CR>jq@a', 'ab\ncd\nef', [1, 0]],
      ['ab\ncd\nef', 'qa:g!//d<CR>jq@a', 'ab\ncd\nef', [1, 0]],
      ['ab\ncd\nef', 'qa:g//d|norm x<CR>jxq@a', 'ab\nd\nef', [1, 0]],
      ['ab\ncd\nef', 'qa:%g//d<CR>jxq@a', 'ab\nd\nef', [1, 0]],
      ['ab\ncd\nef', 'qa:g//d<CR>jq2@a', 'ab\ncd\nef', [1, 0]],
      ['ab\ncd\nef', ':norm :g//d<C-v><CR>x<CR>', 'ab\ncd\nef', [0, 0]],
      ['ab\ncd\nef', 'qa:g//d<CR>jq:g/c/d<CR>', 'ab\nef', [1, 0]],
      ['ab\ncd\nef', '/c<CR>gg:g//d<CR>', 'ab\nef', [1, 0]],
      ['ab\ncd\nef\ngh', 'qa:g/./g//d<CR>jxq@a', '', [0, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
    expect(run('ab\ncd', ':g//d<CR>').message).toBe('No hay una búsqueda anterior');
  });

  it(':g se puede abreviar como en Vim (:gl, :glob, :vg…) y puede llevar blancos antes del patrón (#207)', () => {
    // Lo esperado sale de `loop.py vim`. En la tabla de Vim el nombre es `:g[lobal]` (con `!`) y `:v[global]` (sin `!`,
    // E477), y como en `find_ex_command` termina en la primera no letra: `:vlobal` y `:globall` no son comandos (E492),
    // y `:g!lobal` es `:g!` con una letra como separador (E146). Todos cortan la macro. Como en `do_one_cmd`, los blancos
    // tras el nombre se saltan: `:g /ab/d` es `:g/ab/d`. El `|` de adentro sigue siendo del comando del `:g`. Una `\` no
    // separa el patrón (E10): `:globa!\w!d` es un error, no un `:g!` con `\` por separador.
    const text = 'ab\ncd\nab\nef';
    const cases: [string, string, Pos][] = [
      [':gl/ab/d<CR>', 'cd\nef', [1, 0]],
      [':glob/ab/d<CR>', 'cd\nef', [1, 0]],
      [':globa/ab/d<CR>', 'cd\nef', [1, 0]],
      [':global!/ab/d<CR>', 'ab\nab', [1, 0]],
      [':gl!/ab/d<CR>', 'ab\nab', [1, 0]],
      [':g!!ab!d<CR>', 'ab\nab', [1, 0]],
      [':vg/ab/d<CR>', 'ab\nab', [1, 0]],
      [':vglo/ab/d<CR>', 'ab\nab', [1, 0]],
      [':vglobal/ab/d<CR>', 'ab\nab', [1, 0]],
      [':g /ab/d<CR>', 'cd\nef', [1, 0]],
      [':gl /ab/d<CR>', 'cd\nef', [1, 0]],
      [':v /ab/d<CR>', 'ab\nab', [1, 0]],
      [':3,4gl/ab/d<CR>', 'ab\ncd\nef', [2, 0]],
      [':gl/ab/s/b/X/|s/a/Y/<CR>', 'YX\ncd\nYX\nef', [2, 0]],
      [':vg/ab/s/c/X/|s/d/Y/<CR>', 'ab\nXY\nab\nef', [3, 0]],
      [':g/ab/vgl/zz/s/a/Z/<CR>', 'Zb\ncd\nZb\nef', [2, 0]],
      [':norm :glo/ab/d<C-v><CR><CR>', 'cd\nef', [1, 0]],
      ['qa:gl/ab/d<CR>q:2,$d<CR>@a', 'cd', [0, 0]],
      ['qa:vlobal/ab/d<CR>jq@a', text, [1, 0]],
      ['qa:globall/ab/d<CR>jq@a', text, [1, 0]],
    ];
    for (const [keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
    const five = 'ab\ncd\nab\nef\ngh';
    for (const keys of ['qa:v!/ab/d<CR>jq@a', 'qa:vgl!/ab/d<CR>jq@a', 'qa:g\\w\\d<CR>jq@a', 'qa:globa!\\w!d<CR>jq@a']) {
      expect([keys, run(five, keys).text, run(five, keys).cursor]).toEqual([keys, five, [1, 0]]);
    }
    expect(run(five, 'qa:g!lobal/ab/d<CR>jjq@a').cursor).toEqual([2, 0]);
  });

  it(':g toma un dígito o un _ por separador, y \\/, \\? y \\& reusan la última búsqueda o la última sustitución (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `check_regexp_delim` de Vim, solo una letra no separa el patrón (E146): un
    // dígito o un `_` sí (`:g1ab1d`). Como `ex_global`, `\/` y `\?` toman el patrón de la última búsqueda (`RE_SEARCH`:
    // `/`, `?`, `*`, una dirección con patrón o un `:g`, no un `:s`), y `\&` el de la última sustitución (`RE_SUBST`: un
    // `:s` o un `:g`). Sin ese patrón es un error que corta la macro (E35 y E33). Otra letra tras la `\` sigue siendo E10.
    const text = 'ab\ncd\nab\nef';
    const cases: [string, string, Pos][] = [
      [':g1ab1d<CR>', 'cd\nef', [1, 0]],
      [':g_ab_d<CR>', 'cd\nef', [1, 0]],
      [':g9ab9d<CR>u', text, [0, 0]],
      [':g_ab_s/b/X/<CR>', 'aX\ncd\naX\nef', [2, 0]],
      [':g7ab7norm x<CR>', 'b\ncd\nb\nef', [2, 0]],
      [':v1ab1d<CR>', 'ab\nab', [1, 0]],
      [':3,4gl1ab1d<CR>', 'ab\ncd\nef', [2, 0]],
      ['/cd<CR>:g\\/d<CR>', 'ab\nab\nef', [1, 0]],
      ['/cd<CR>:g\\?d<CR>', 'ab\nab\nef', [1, 0]],
      ['/cd<CR>:v\\/d<CR>', 'cd', [0, 0]],
      ['/cd<CR>:g! \\/d<CR>', 'cd', [0, 0]],
      ['/ab<CR>:g\\/s/b/Y/<CR>', 'aY\ncd\naY\nef', [2, 0]],
      ['/ab<CR>:g\\/s//Y/<CR>', 'Y\ncd\nY\nef', [2, 0]],
      ['/ab<CR>:g\\/norm x<CR>', 'b\ncd\nb\nef', [2, 0]],
      ['*:g\\/d<CR>', 'cd\nef', [1, 0]],
      [':g/cd/<CR>:g\\/d<CR>', 'ab\nab\nef', [1, 0]],
      [':g/ab/g\\/s/b/Y/<CR>', 'aY\ncd\naY\nef', [2, 0]],
      ['/cd<CR>:1s/ab/Q/<CR>:g\\/d<CR>', 'Q\nab\nef', [1, 0]],
      ['/cd<CR>:2s/cd/Q/<CR>:g\\/d<CR>', 'ab\nQ\nab\nef', [1, 0]],
      [':s/ab/X/<CR>/ef<CR>:g\\/d<CR>', 'X\ncd\nab', [2, 0]],
      [':s/ab/X/<CR>/ef<CR>:g\\&d<CR>', 'X\ncd\nef', [2, 0]],
      ['/ef<CR>:s//Z/<CR>:g\\&d<CR>', 'ab\ncd\nab\nZ', [3, 0]],
      [':g/cd/<CR>:g\\&d<CR>', 'ab\nab\nef', [1, 0]],
      [':s/ab/X/<CR>:&&<CR>:g\\&d<CR>', 'X\ncd\nef', [2, 0]],
      // `n`, `N`, `/<CR>` y `?<CR>` repiten el último patrón usado y lo dejan como el de la última búsqueda.
      [':s/ab/X/<CR>n:g\\/d<CR>', 'X\ncd\nef', [2, 0]],
      [':s/ab/X/<CR>N:g\\/d<CR>', 'X\ncd\nef', [2, 0]],
      [':s/ab/X/<CR>/<CR>:g\\/d<CR>', 'X\ncd\nef', [2, 0]],
      [':s/ab/X/<CR>?<CR>:g\\?d<CR>', 'X\ncd\nef', [2, 0]],
      // Sin la búsqueda o la sustitución que piden, nada cambia: `:s` no pone la búsqueda, ni `/` la sustitución.
      [':s/ab/X/<CR>:g\\/d<CR>', 'X\ncd\nab\nef', [0, 0]],
      ['/cd<CR>:g\\&d<CR>', text, [1, 0]],
      ['j*:g\\&d<CR>', text, [1, 0]],
    ];
    for (const [keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
    const five = 'ab\ncd\nab\nef\ncd';
    expect(run(five, '/ab<CR>:s/cd/X/<CR>n:g\\/d<CR>').text).toBe('ab\nab\nef');
    expect(run(five, ':s/ab/X/<CR>3n:g\\/d<CR>').text).toBe('X\ncd\nef\ncd');
    // Un error corta la macro: la `j` del final no corre.
    for (const keys of ['qa:g\\/d<CR>jq@a', 'qa:g!\\&d<CR>jq@a', 'qa:g\\xd<CR>jq@a', 'qa:ga1d<CR>jq@a']) {
      expect([keys, run(text, keys).text, run(text, keys).cursor]).toEqual([keys, text, [1, 0]]);
    }
  });

  it(':s toma un _ por separador, se abrevia como en Vim y salta los blancos tras el nombre (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `do_sub` de Vim, no separan una letra (E146), un dígito (la cuenta), `|`
    // ni `"` (un comentario): un `_` sí. `:s[ubstitute]` se abrevia hasta `:s`, también para repetir (`:sub`), y los
    // blancos tras el nombre se saltan (`:s /a/Z/`, `:s &` con `&` por separador).
    const text = 'ab\ncd\nab';
    const cases: [string, string, Pos][] = [
      [':s_a_X_<CR>', 'Xb\ncd\nab', [0, 0]],
      [':%s_a_X_<CR>', 'Xb\ncd\nXb', [2, 0]],
      [':s_a_X<CR>', 'Xb\ncd\nab', [0, 0]],
      [':s_a<CR>', 'b\ncd\nab', [0, 0]],
      [':s_a_X_3<CR>', 'Xb\ncd\nXb', [2, 0]],
      [':s_a_\\__<CR>', '_b\ncd\nab', [0, 0]],
      [':s_a_~_<CR>', 'b\ncd\nab', [0, 0]],
      [':s_a_X_|s_b_Y_<CR>', 'XY\ncd\nab', [0, 0]],
      [':s_a_X_<CR>u', text, [0, 0]],
      [':s_a_X_<CR>jg&', 'Xb\ncd\nXb', [2, 0]],
      [':s_a_X_c<CR>y', 'Xb\ncd\nab', [0, 0]],
      ['/ab<CR>:s__X_<CR>', 'ab\ncd\nX', [2, 0]],
      [':g/ab/s_b_Q_<CR>', 'aQ\ncd\naQ', [2, 0]],
      ['qa:s_c_X_<CR>jq@a', 'ab\nXd\nab', [2, 0]],
      [':su_a_X_<CR>', 'Xb\ncd\nab', [0, 0]],
      [':substitut-a-X-<CR>', 'Xb\ncd\nab', [0, 0]],
      [':s _a_X_<CR>', 'Xb\ncd\nab', [0, 0]],
      [':s/b/Q/<CR>j:s  /c/Z/<CR>', 'aQ\nZd\nab', [1, 0]],
      // Un `|` dentro del patrón o del reemplazo es una letra más, con cualquier separador y abreviatura.
      [':%s_c_|_<CR>', 'ab\n|d\nab', [1, 0]],
      [':g/c/s_c_X|Y_<CR>', 'ab\nX|Yd\nab', [1, 0]],
      [':su-c|-Z-<CR>', text, [0, 0]],
      // `:s1a1X1` no es un patrón nuevo, y `:s|…` es `:s` y otro comando.
      [':s/b/Q/<CR>2G:s1a1X1<CR>', 'aQ\ncd\nab', [1, 0]],
      [':s/b/Q/<CR>3G:s|s/a/Z/<CR>', 'aQ\ncd\nZQ', [2, 0]],
    ];
    for (const [keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
    const three = 'ab\nab\nab';
    const again: [string, string, Pos][] = [
      [':s/b/Q/g<CR>j:s &<CR>', 'aQ\na\nab', [1, 0]],
      [':s/b/Q/g<CR>j:s #<CR>', 'aQ\na\nab', [1, 0]],
      [':s/b/Q/g<CR>j:sub<CR>', 'aQ\naQ\nab', [1, 0]],
      [':s/b/Q/g<CR>j:su 2<CR>', 'aQ\naQ\naQ', [2, 0]],
      [':s/b/Q/g<CR>j:sub2<CR>', 'aQ\naQ\naQ', [2, 0]],
      [':s/b/Q/g<CR>j:substitut<CR>', 'aQ\naQ\nab', [1, 0]],
      [':s/b/Q/<CR>:%sub<CR>', 'aQ\naQ\naQ', [2, 0]],
    ];
    for (const [keys, want, cursor] of again) {
      const v = run(three, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
  });

  it('en :s, un " empieza un comentario que llega hasta el final, también el |, y & separa como cualquier otro (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `do_sub` de Vim, después de las opciones y la cuenta un `"` es un comentario:
    // `:s"…` repite la última sustitución y `:s/a/X/"…` la hace, y lo que sigue al `"` no corre, ni tras un `|`. Dentro del
    // reemplazo, `"` es una letra más. Un `&` pegado al nombre es el separador: un `|` en su patrón es una letra más.
    const text = 'aa\naa\na|b';
    const cases: [string, string, Pos][] = [
      [':s/a/X/<CR>j:s"c<CR>', 'Xa\nXa\na|b', [1, 0]],
      [':s/a/X/<CR>j:s g"c<CR>', 'Xa\nXX\na|b', [1, 0]],
      [':s/a/X/<CR>j:sub"c<CR>', 'Xa\nXa\na|b', [1, 0]],
      [':s/a/X/<CR>j:s 2"c<CR>', 'Xa\nXa\nX|b', [2, 0]],
      [':s/a/X/<CR>j:&&"c<CR>', 'Xa\nXa\na|b', [1, 0]],
      [':s/a/X/<CR>j:s"|s/a/Y/<CR>', 'Xa\nXa\na|b', [1, 0]],
      [':s/a/X/<CR>:s g"c|s/a/Z/<CR>', 'XX\naa\na|b', [0, 0]],
      [':s/a/X/<CR>:sg2"c<CR>', 'XX\nXX\na|b', [1, 0]],
      [':s/a/X/<CR>j:s"c<CR>u', 'Xa\naa\na|b', [1, 0]],
      [':s/a/X/<CR>j:s"c<CR>@:', 'Xa\nXX\na|b', [1, 0]],
      [':s/a/X/<CR>:s"x<CR>:s<CR>', 'XX\naa\na|b', [0, 0]],
      [':s/a/X/"c<CR>', 'Xa\naa\na|b', [0, 0]],
      [':s/a/X/g"c<CR>', 'XX\naa\na|b', [0, 0]],
      [':s/a/X/ "c|s/a/Y/<CR>', 'Xa\naa\na|b', [0, 0]],
      [':s/a/X/g 2"c<CR>', 'XX\nXX\na|b', [1, 0]],
      [':s/a/X/&"<CR>', 'Xa\naa\na|b', [0, 0]],
      [':g/a/s/a/X/"c<CR>', 'Xa\nXa\nX|b', [2, 0]],
      [':s/a/X/|s/a/Y/"c<CR>', 'XY\naa\na|b', [0, 0]],
      [':s/a/X/g "c<CR>j:&&<CR>', 'XX\nXX\na|b', [1, 0]],
      // En el reemplazo, `"` es una letra más; tras las opciones, otra cosa que no sea `"` ni `|` es un error.
      [':s/a/X"c<CR>', 'X"ca\naa\na|b', [0, 0]],
      [':s/a/X/<CR>:s g x<CR>', 'Xa\naa\na|b', [0, 0]],
      // Solo `:s` lleva una opción pegada: `:substituteg` no es un comando.
      [':s/a/X/<CR>G:substituteg"c<CR>', 'Xa\naa\na|b', [2, 0]],
      [':s/a/X/<CR>G:substitutegi<CR>', 'Xa\naa\na|b', [2, 0]],
      // `&` por separador: el `|` de su patrón o su reemplazo no corta la línea.
      ['jj:s&a|&Q&<CR>', 'aa\naa\nQb', [2, 0]],
      ['jj:s&|&Q&<CR>', 'aa\naa\naQb', [2, 0]],
      [':s&a|b&X&<CR>', text, [0, 0]],
      [':s&a&X&|s/a/Y/<CR>', 'XY\naa\na|b', [0, 0]],
      ['jj:s&|s/b/Y/<CR>', text, [2, 0]],
      [':s/a/X/<CR>jj:s&&|Q&<CR>', 'Xa\naa\n|Q|b', [2, 0]],
      ['jj:s &|&Q&<CR>', 'aa\naa\naQb', [2, 0]],
      ['jj:su&|&Q&"c|s/b/Y/<CR>', 'aa\naa\naQb', [2, 0]],
      ['qa:s&|&Q&<CR>jq@a', text, [1, 0]],
    ];
    for (const [keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
  });

  it(':sg, :si, :sI, :sr y :sc repiten con esa opción, también con un comentario, y :~ repite con la última búsqueda (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `find_ex_command` de Vim, `:s` con una opción pegada es `:s` (no `:sim`,
    // `:sil`, `:sig`, `:sre`, `:scs` ni `:scr`, que son otros comandos), y como `do_sub`, un `"` tras las opciones empieza
    // un comentario. `:~` es `:&` con la última búsqueda en vez del último patrón de `:s`: el de `/`, o el de un `:g`.
    const text = 'aA\naA\nab';
    const cases: [string, string, Pos][] = [
      [':s/A/X/<CR>j:si<CR>', 'aX\nXA\nab', [1, 0]],
      [':s/A/X/<CR>j:si"c<CR>', 'aX\nXA\nab', [1, 0]],
      [':s/A/X/<CR>j:sig<CR>', 'aX\naA\nab', [1, 0]],
      [':s/A/X/<CR>j:sil<CR>', 'aX\naA\nab', [1, 0]],
      [':s/A/X/<CR>j:sI<CR>', 'aX\naX\nab', [1, 0]],
      [':s/A/X/<CR>j:sI"c|s/b/Y/<CR>', 'aX\naX\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:sr<CR>', 'XX\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:sr"c<CR>', 'XX\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:sre<CR>', 'XA\naA\nab', [0, 1]],
      [':s/a/X/<CR>j:sc<CR>y', 'XA\nXA\nab', [1, 0]],
      [':s/a/X/<CR>j:sc<CR>n', 'XA\naA\nab', [1, 0]],
      [':s/a/X/<CR>j:sc"c<CR>y', 'XA\nXA\nab', [1, 0]],
      [':s/A/X/<CR>j:sin<CR>', 'aX\naA\nab', [1, 0]],
      [':s/A/X/<CR>j:sie<CR>', 'aX\nXA\nab', [1, 0]],
      [':s/A/X/<CR>j:sig2<CR>', 'aX\naA\nab', [1, 0]],
      [':s/A/X/<CR>j:si 2<CR>', 'aX\nXA\nXb', [2, 0]],
      [':s/A/X/<CR>j:sir<CR>', 'aX\nXA\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:sri<CR>', 'XX\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:srg<CR>', 'XX\naA\nab', [0, 0]],
      [':s/A/X/<CR>j:sIr<CR>', 'aX\naX\nab', [1, 0]],
      [':s/A/X/<CR>j:sIg<CR>', 'aX\naX\nab', [1, 0]],
      [':s/A/X/<CR>j:siI<CR>', 'aX\naX\nab', [1, 0]],
      [':s/a/X/<CR>j:sic<CR>y', 'XA\nXA\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:~<CR>', 'XX\naA\nab', [0, 0]],
      [':s/a/X/<CR>j/b<CR>:~<CR>', 'XA\naA\naX', [2, 0]],
      [':s/a/X/g<CR>j/A<CR>:~&<CR>', 'XA\naX\nab', [1, 0]],
      [':s/a/X/<CR>j/A<CR>:~g<CR>', 'XA\naX\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:~"c|s/a/Y/<CR>', 'XX\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:~|s/a/Y/<CR>', 'XX\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:2~<CR>', 'XA\naX\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:~ 2<CR>', 'XX\naX\nab', [1, 0]],
      [':~<CR>', 'aA\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:~<CR>j:s<CR>', 'XX\naX\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:~<CR>u', 'XA\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:~<CR>j@:', 'XX\naX\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:~x<CR>', 'XA\naA\nab', [0, 1]],
      [':s/a/X/<CR>j:sg"c<CR>', 'XA\nXA\nab', [1, 0]],
      [':s/A/X/<CR>j:sp<CR>', 'aX\naA\nab', [1, 0]],
      [':s/a/X/<CR>j:scs<CR>', 'XA\naA\nab', [1, 0]],
      [':s/a/X/<CR>j:scr<CR>', 'XA\naA\nab', [1, 0]],
      [':s/A/X/<CR>j:sim<CR>', 'aX\naA\nab', [1, 0]],
      [':s/a/X/<CR>/A<CR>:%~<CR>', 'XX\naX\nab', [1, 0]],
      [':g/a/~<CR>', 'aA\naA\nab', [0, 0]],
      [':s/a/X/<CR>/A<CR>:g/a/~<CR>', 'XA\nXA\nXb', [2, 0]],
    ];
    for (const [keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
  });

  it(':p, :P, :nu, :# y :l dejan el cursor en el primer no blanco de la última línea que muestran (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `ex_print` de Vim, no cambian el texto ni guardan un paso de deshacer:
    // llevan el cursor al primer no blanco de la última línea del rango, o de las `cuenta` líneas desde ella (recortadas al
    // final), con las opciones `l`, `#` y `p` después de la cuenta. No admiten `!`, y `:n` es `:next`, no `:number`.
    const text = '  ab\nxab\n\tab c\nd';
    const cases: [string, string, Pos][] = [
      [':g/ab/p<CR>', text, [2, 1]],
      [':2p<CR>', text, [1, 0]],
      [':p<CR>', text, [3, 0]],
      [':1,3p<CR>', text, [2, 1]],
      [':1p 2<CR>', text, [1, 0]],
      [':1p2<CR>', text, [1, 0]],
      [':1p  3<CR>', text, [2, 1]],
      [':3p 9<CR>', text, [3, 0]],
      [':1p 2 l<CR>', text, [1, 0]],
      [':1p l<CR>', text, [0, 2]],
      [':1p #<CR>', text, [0, 2]],
      [':1p lp#<CR>', text, [0, 2]],
      [':1p "c<CR>', text, [0, 2]],
      [':2,3nu<CR>', text, [2, 1]],
      [':1num<CR>', text, [0, 2]],
      [':1nu2<CR>', text, [1, 0]],
      [':1#<CR>', text, [0, 2]],
      [':1#2<CR>', text, [1, 0]],
      [':3l<CR>', text, [2, 1]],
      [':1li<CR>', text, [0, 2]],
      [':1list<CR>', text, [0, 2]],
      [':1l2<CR>', text, [1, 0]],
      [':1pr<CR>', text, [0, 2]],
      [':1print<CR>', text, [0, 2]],
      [':1P<CR>', text, [0, 2]],
      [':1Pr<CR>', text, [0, 2]],
      [':1Print<CR>', text, [0, 2]],
      [':1;+1p<CR>', text, [1, 0]],
      [':g/a/nu<CR>', text, [2, 1]],
      [':g/x/p 2<CR>', text, [2, 1]],
      [':1,2p<CR>u', text, [1, 0]],
      [':1p|s/a/X/<CR>', '  Xb\nxab\n\tab c\nd', [0, 2]],
      [':1p 2|s/a/X/<CR>', '  ab\nxXb\n\tab c\nd', [1, 0]],
      [':1p x<CR>', text, [3, 0]],
      [':1p 0<CR>', text, [3, 0]],
      [':1p -2<CR>', text, [3, 0]],
      [':1p l 2<CR>', text, [3, 0]],
      [':1p2x<CR>', text, [3, 0]],
      [':2p!<CR>', text, [3, 0]],
      [':1nu!<CR>', text, [3, 0]],
      [':1l!<CR>', text, [3, 0]],
      [':1n<CR>', text, [3, 0]],
      [':1,2Pri2<CR>', text, [1, 0]],
      [':1P2x<CR>', text, [0, 2]],
      [':1P 2<CR>', text, [1, 0]],
      [':1li "c|s/^/X/<CR>', text, [0, 2]],
      [':2#!<CR>', text, [3, 0]],
      [':#!x|s/^/X/<CR>', text, [3, 0]],
      [':v/a/#!<CR>', text, [3, 0]],
      [':v/a/pr "c|s/^/X/<CR>', text, [3, 0]],
      ['$:/b/# "c|s/^/X/<CR>', text, [0, 2]],
    ];
    // Como `ex_print`, fijan la marca de salto (no dentro de un `:g`, ni si la cuenta no vale).
    const jumps: [string, Pos][] = [
      [":1p<CR>''", [4, 0]],
      [':1p<CR>``', [4, 0]],
      [":g/a/p<CR>''", [4, 0]],
      [":1p x<CR>''", [0, 2]],
      [':2p<CR><C-o>', [4, 0]],
    ];
    for (const [keys, cursor] of jumps) {
      const v = run('  ab\nxab\n\tab c\nd\ne', keys, [4, 0]);
      expect([keys, v.cursor]).toEqual([keys, cursor]);
    }
    for (const [keys, cursor] of [['$:2p<CR>j', [2, 2]], ['$:2p<CR>k', [0, 2]]] as [string, Pos][]) {
      const v = run('abcdef\n  xyz\nabcdef', keys);
      expect([keys, v.cursor]).toEqual([keys, cursor]);
    }
    for (const [keys, want, cursor] of cases) {
      const v = run(text, keys, [3, 0]);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
  });

  it(':s///r con su propio patrón no toma la última búsqueda, y u tras :t o :co hacia $ vuelve a la penúltima (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `do_sub` de Vim, la `r` solo elige el patrón al repetir (`:&r`, `:sr`,
    // `:~`): `:s/b/X/r` usa «b», que queda como última búsqueda y última sustitución.
    const subs: [string, string, string, Pos][] = [
      ['ab\nab', '/a<CR>:s/b/X/r<CR>', 'ab\naX', [1, 0]],
      ['ab\nab', '/a<CR>:s/b/X/r<CR>j:&&<CR>', 'ab\naX', [1, 0]],
      ['ab\nab', '/a<CR>:s/b/X/r<CR>j:s<CR>', 'ab\naX', [1, 0]],
      ['ab\nab', '/a<CR>:s/b/X/r<CR>jn', 'ab\naX', [0, 1]],
      ['ab\nab', '/a<CR>:s/b/X/gr<CR>j:~<CR>', 'ab\naX', [1, 0]],
      ['abc\nabc', ':s/b/X/<CR>/a<CR>:s//Y/r<CR>', 'aXc\nYbc', [1, 0]],
      ['abc\nabc', ':s/b/X/<CR>/c<CR>j:s//Y/<CR>', 'aXc\nabY', [1, 0]],
      ['abc\nabc', '/c<CR>:s/b/X/r<CR>j:s//Y/<CR>', 'aXc\naYc', [1, 0]],
      ['abc\nabc', ':s/b/X/r<CR>', 'aXc\nabc', [0, 0]],
      ['abc\nabc', '/a<CR>:s/b/X/&r<CR>', 'abc\naXc', [1, 0]],
    ];
    for (const [text, keys, want, cursor] of subs) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
    // Como `u_undoredo`, deshacer lo que entró después de la última línea deja el cursor en la última, y si el de antes
    // estaba justo encima, vuelve a él con su columna; si no, al primer no blanco de la última.
    const copies: [Pos, string, Pos][] = [
      [[2, 2], ':1t$<CR>u', [2, 2]],
      [[2, 0], ':t$<CR>u', [2, 0]],
      [[2, 0], ':co$<CR>u<C-r>u', [2, 0]],
      [[0, 0], ':1t$<CR>u', [3, 2]],
      [[1, 1], ':1,2t$<CR>u', [3, 2]],
      [[3, 0], ':1t$<CR>u', [3, 0]],
      [[2, 2], ':$t$<CR>u', [2, 2]],
    ];
    for (const [start, keys, cursor] of copies) {
      const v = run('a\nbb\nccc\n  d', keys, start);
      expect([start, keys, v.text, v.cursor]).toEqual([start, keys, 'a\nbb\nccc\n  d', cursor]);
    }
  });

  it(':s con las opciones tras un espacio es un error, y uno que falla en sus opciones deja su reemplazo para :&& (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `do_sub` de Vim, las opciones van pegadas a la última barra de un `:s`
    // nuevo (al repetir, `:& g`, se salta el espacio); después de un espacio caben la cuenta, un `"` o el final, y lo
    // demás es E488. Antes de leer las opciones ya guardó el reemplazo, y las que leyó hasta el error también quedan:
    // `:&&` y `:~` los usan con el patrón de antes. La última búsqueda y el `~` del reemplazo no cambian.
    const cases: [string, string, string, Pos][] = [
      ['ab\nab', ':s/b/X/ g<CR>', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/b/X/ &<CR>', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/b/X/ 2<CR>', 'aX\naX', [1, 0]],
      ['ab\nab', ':s/b/X/g 2<CR>', 'aX\naX', [1, 0]],
      ['ab\nab', ':s/b/X/ "c<CR>', 'aX\nab', [0, 0]],
      ['ab\nab', '/a<CR>:s/b/X/ g<CR>jn', 'ab\nab', [0, 0]],
      ['aa\naa\naa', ':s/a/Y/<CR>u:& gz<CR>j:&&<CR>', 'aa\nYY\naa', [1, 0]],
      ['aa\naa\naa', ':s/a/Y/g<CR>u:& z<CR>j:&&<CR>', 'aa\nYa\naa', [1, 0]],
      ['aa\naa', ':s/a/Y/<CR>u:s/a/X/gz<CR>j:&&<CR>', 'aa\nXX', [1, 0]],
      ['aa\naa', ':s/a/Y/g<CR>u:s/a/X/ g<CR>j:&&<CR>', 'aa\nXa', [1, 0]],
      ['aa\naa', ':s/a/Y/g<CR>u:s/a/X/g0<CR>j:&&<CR>', 'aa\nXX', [1, 0]],
      ['aa\naa', ':s/a/Y/<CR>u:s/a/X/&gz<CR>j:&&<CR>', 'aa\nXX', [1, 0]],
      ['ab\nab', ':s/b/Y/<CR>u:s/a/X/z<CR>j:s/a/~/<CR>', 'ab\nYb', [1, 0]],
      ['ab\nab', ':s/b/X/z<CR>j:s/a/~/<CR>', 'ab\nb', [1, 0]],
      ['ab\nab', ':s/b/Y/<CR>u:s/c/X/r&<CR>j:~<CR>', 'ab\naX', [1, 0]],
      ['ab\nab', ':s/b/X/z<CR>jn', 'ab\nab', [1, 0]],
      ['ab\nab', ':s/a/X/z<CR>j:&&<CR>', 'ab\nab', [1, 0]],
      ['aa\naa\naa', ':s/a/X/z<CR>/a<CR>:~<CR>', 'Xa\naa\naa', [0, 0]],
      // Sin patrón, falla antes de leer el `~`: el de después sigue siendo el de antes.
      ['ab\nab', ':s//X/<CR>:s/a/~/<CR>', 'b\nab', [0, 0]],
      ['ab\nab', ':s/b/X/z<CR>:sr<CR>:s/a/~/<CR>', 'b\nab', [0, 0]],
      ['ab\nab', ':s/b/X/p&<CR>:s<CR>:s/a/Y~/<CR>', 'Yb\nab', [0, 0]],
      // Sin una sustitución antes, el patrón que queda es el de un `:g`.
      ['aa\nba', ':g/a/s<CR>:s/c/Y/ n<CR>:%&&<CR>', 'Ya\nbY', [1, 0]],
      // Lo mismo con un patrón inválido o uniendo con `:s/\n//`; contando con `n`, el `~` sí cambia.
      ['ab\nab', ':s/b/Y/<CR>u:s/\\(/X/<CR>:s/a/~/<CR>', 'Yb\nab', [0, 0]],
      ['ab\nab', ':s/b/Y/<CR>u:s/\\n//<CR>u:s/a/~/<CR>', 'Yb\nab', [0, 0]],
      ['ab\nab', ':s/b/Y/<CR>u:s/a/X/n<CR>:s/a/~/<CR>', 'Xb\nab', [0, 0]],
      // Tras `:s`, una letra que no es opción sería el separador de un patrón nuevo (E146): no guarda nada, y `:&&`
      // sigue con su `g`. Tras `:&`, sí borra las opciones.
      ['aa\naa', ':s/a/Y/g<CR>u:s z<CR>j:&&<CR>', 'aa\nYY', [1, 0]],
      ['aa\naa', ':s/a/Y/g<CR>u:s n<CR>j:&&<CR>', 'aa\nYY', [1, 0]],
      ['aa\naa', ':s/a/Y/g<CR>u:su z<CR>j:&&<CR>', 'aa\nYY', [1, 0]],
      ['aa\naa', ':s/a/Y/g<CR>u:g/a/s z<CR>j:&&<CR>', 'aa\nYY', [1, 0]],
      ['aa\naa', ':s/a/Y/g<CR>u:s Iz<CR>j:&&<CR>', 'aa\nYa', [1, 0]],
      ['aa\naa', ':s/a/Y/g<CR>u:& z<CR>j:&&<CR>', 'aa\nYa', [1, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
    // El error dice qué sobra, como E488.
    expect(run('ab', ':s/b/X/ g<CR>').message).toMatch(/pegadas/);
  });

  it(':s con `e` y una cuenta 0 no es error, `ee` vuelve a avisar, y un patrón que no compila queda como búsqueda (#207)', () => {
    // Lo esperado sale de `loop.py vim`. Como `do_sub` de Vim, cada `e` da vuelta el aviso (`ee` avisa otra vez), y con
    // él una cuenta 0 no es E939: el rango queda vacío, no cambia nada y lo que sigue al `|` corre, pero el patrón, la
    // última búsqueda y el `~` sí se guardan. Como `search_regcomp`, un patrón que no compila ya quedó en el historial y
    // como última búsqueda: `n` lo vuelve a usar y falla.
    const cases: [string, string, string, Pos][] = [
      ['ab\nab\nab', ':2s/b/X/e 0<CR>', 'ab\nab\nab', [0, 0]],
      ['ab\nab\nab', ':s/b/X/e 0|s/a/Y/<CR>', 'Yb\nab\nab', [0, 0]],
      ['ab\nab\nab', ':2s/b/X/e 0<CR>n', 'ab\nab\nab', [0, 1]],
      ['ab\nab\nab', ':s/b/X/e 0<CR>:2&&<CR>', 'ab\naX\nab', [1, 0]],
      ['ab\nab\nab', ':s/b/Q/<CR>u:s/a/Z~/e 0<CR>:3s/a/~/<CR>', 'ab\nab\nZQb', [2, 0]],
      ['ab\nab\nab', ':s/b/X/e<CR>u:&& 0|s/a/Y/<CR>', 'Yb\nab\nab', [0, 0]],
      ['ab\nab\nab', ':2s/b/X/ne 0|s/a/Y/<CR>', 'Yb\nab\nab', [0, 0]],
      ['ab\nab\nab', ':2s/b/X/ce 0|s/a/Y/<CR>', 'Yb\nab\nab', [0, 0]],
      ['ab\nab\nab', ':s/b/X/ee 0|s/a/Y/<CR>', 'ab\nab\nab', [0, 0]],
      ['ab\nab\nab', ':s/b/X/eee 0|s/a/Y/<CR>', 'Yb\nab\nab', [0, 0]],
      ['ab\nab\nab', ':s/b/X/ 0|s/a/Y/<CR>', 'ab\nab\nab', [0, 0]],
      ['ab\nab', ':s/b/X/ 00|s/a/Y/<CR>', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/b/X/e 00|s/a/Y/<CR>', 'Yb\nab', [0, 0]],
      ['ab\nab', ':s/z/X/ee|s/a/Y/<CR>', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/z/X/eee|s/a/Y/<CR>', 'Yb\nab', [0, 0]],
      ['ab\nab', ':s/z/X/e<CR>:&&e|s/a/Y/<CR>', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/z/X/e<CR>:&&|s/a/Y/<CR>', 'Yb\nab', [0, 0]],
      ['ab\nab', ':s/z/X/nee|s/a/Y/<CR>', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/z/X/cee|s/a/Y/<CR>', 'ab\nab', [0, 0]],
      // Un patrón que no compila: `n` lo usa y falla, y está en el historial antes que `b`.
      ['ab\nab', '/b<CR>gg:s/\\(/X/<CR>n', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/\\(/X/<CR>/b<CR>/<Up><Up><CR>', 'ab\nab', [0, 1]],
      ['ab\nab', '/b<CR>gg:s/\\(/X/e<CR>n', 'ab\nab', [0, 0]],
      ['ab\nab', ':s/\\(/X/e|s/a/Y/<CR>', 'ab\nab', [0, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, want, cursor, 'normal']);
    }
  });

  it('@ con un registro que nunca se puso falla y corta lo que sigue; @: repite la línea que corresponde (#207)', () => {
    // Lo esperado sale de `loop.py vim`. `do_execreg` de Vim falla sin mensaje con un registro sin poner (no con uno
    // vacío por `qaq`, ni con `"_`). La línea de `:` que escribió el jugador pasa a ser la de `@:` cuando otra línea de
    // `:` termina de correr adentro de ella (salvo que esa haya corrido `@:`), y no queda si corrió `@:`. `@@` sin una
    // macro antes (E748) y `@.` sin nada escrito (E29) son errores: cortan también el `:g`.
    const cases: [string, string, string, Pos][] = [
      ['abc', ':norm @aix<CR>', 'abc', [0, 0]],
      ['abc', 'qbq:norm @bix<CR>', 'xabc', [0, 0]],
      ['abc', ':norm @_ix<CR>', 'xabc', [0, 0]],
      ['abc', ':norm @"ix<CR>', 'abc', [0, 0]],
      ['uno\ndos\ntres\ncuatro\ncinco\nseis', ':g/o/norm Ax<C-v><Esc>@q<CR>', 'unox\ndosx\ntres\ncuatrox\ncincox\nseis', [4, 5]],
      ['a\nb\nc\nd\ne', ':norm :1d<C-v><CR>@:<CR>', '', [0, 0]],
      ['a\nb\nc\nd\ne', ':norm :1d<C-v><CR><CR>@:', 'c\nd\ne', [0, 0]],
      ['a\nb\nc\nd\ne\nf', ':g/^/norm :1d<C-v><CR>@:<CR>', '', [0, 0]],
      ['aaa\nb', ':s/a/X/<CR>:norm @:<CR>', 'XXa\nb', [0, 0]],
      ['aaaaaa\nb', ':s/a/X/|norm @:<CR>', 'Xaaaaa\nb', [0, 0]],
      ['aaaaaa', ':s/a/X/<CR>:norm x@:<CR>@:', 'XXaaa', [0, 0]],
      ['aaaaaa', ':s/a/X/<CR>:s/a/Y/|norm @:<CR>@:', 'XYXXaa', [0, 0]],
      ['ab cd\nef\n\na\nef\n  c', 'ma:norm :1d<C-v><CR>@:<CR>u:norm x@:<CR>', '', [0, 0]],
      ['aaaaaa', ':s/a/Y/<CR>:norm :norm @:<C-v><C-v><C-v><CR><C-v><CR><CR>', 'YYaaaa', [0, 0]],
      ['aaaaaa\nb', ':s/a/Y/<CR>:g/a/norm :norm @:<C-v><C-v><C-v><CR><C-v><CR><CR>', 'YYaaaa\nb', [1, 0]],
      ['uno\ndos\ntres\ncuatro\ncinco\nseis', ':g/o/norm @.Ax<CR>', 'uno\ndos\ntres\ncuatro\ncinco\nseis', [0, 0]],
      ['abc def', ':norm @@ix<CR>', 'abc def', [0, 0]],
      ['uno\ndos\ntres\ncuatro\ncinco\nseis', ':g/o/norm Ax<C-v><Esc>@@<CR>', 'unox\ndos\ntres\ncuatro\ncinco\nseis', [0, 3]],
      ['abcdef', 'qaxq@a@@', 'def', [0, 0]],
    ];
    for (const [text, keys, want, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, want, cursor]);
    }
  });

  it(':g y :v le pasan a :normal los espacios del final, como Vim', () => {
    // Comparado con Vim 9 (`vim -Nu NONE -es`): el espacio del final es parte de lo que se teclea.
    expect(run('a\nb', ':g/a/norm I- <CR>').text).toBe('- a\nb');
    expect(run('a\nb\na', ':g/a/norm I- <CR>').text).toBe('- a\nb\n- a');
    expect(run('a\nb', ':v/a/norm A <CR>').text).toBe('a\nb ');
    expect(run('a\nb', ':g!/a/norm A <CR>').text).toBe('a\nb ');
    expect(run('a\nb', ':g/a/norm A  <CR>').text).toBe('a  \nb');
    // Los espacios del principio sí se saltan, y los demás comandos siguen sin mirar los del final.
    expect(run('a\nb', ':g/a/   norm I- <CR>').text).toBe('- a\nb');
    expect(run('a\nb', ':g/a/d <CR>').text).toBe('b');
    expect(run('a\nb', ':g/a/s/a/x/ <CR>').text).toBe('x\nb');
  });

  it(':normal deja de correr las teclas de una línea cuando una falla', () => {
    expect(run('axb\nab', ':%normal fxx<CR>').text).toBe('ab\nab');
  });

  it(':normal corre teclas en cada línea', () => {
    expect(run('a\nb\nc', ':%normal A;<CR>').text).toBe('a;\nb;\nc;');
    expect(run('a\nb\nc', ':%norm I- <CR>').text).toBe('- a\n- b\n- c');
  });

  it(':normal sin rango corre desde donde está el cursor; con rango, desde el principio de cada línea', () => {
    // Lo esperado sale de `loop.py vim` (Vim de verdad, por `feedkeys`): sin rango, Vim no mueve el cursor antes
    // de las teclas; con un rango (también `.`), cada línea empieza en la columna 0.
    const cases: [string, string, string, Pos][] = [
      ['abcdefghijklmnop', 'lx:norm lx<CR>', 'acefghijklmnop', [0, 2]],
      ['abcdef', '$:norm x<CR>', 'abcde', [0, 4]],
      ['uno dos tres', 'w:norm dw<CR>', 'uno tres', [0, 4]],
      ['abcd', 'll:norm hx<CR>', 'acd', [0, 1]],
      ['abcdef', 'll:norm i-<CR>', 'ab-cdef', [0, 2]],
      ['ab\ncd', 'l:norm jx<CR>', 'ab\nc', [1, 0]],
      ['uno dos tres', 'w:.norm dw<CR>', 'dos tres', [0, 0]],
      ['abc\nabc', 'll:2norm x<CR>', 'abc\nbc', [1, 0]],
    ];
    for (const [text, keys, expected, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, expected, cursor]);
    }
  });

  it(':normal con rango sigue en la última línea cuando las de abajo ya no existen (#207)', () => {
    // Lo esperado sale de `loop.py vim`: `ex_normal` de Vim no corrige el rango cuando las teclas borran o unen
    // líneas, y una fila que ya no existe se recorta a la última, que corre las teclas otra vez desde su columna 0.
    const L = 'a b\nc d\ne f\ng h';
    const cases: [string, string, Pos][] = [
      [':%normal J<CR>', 'a b c d\ne f g h', [1, 0]],
      [':%normal 2J<CR>', 'a b c d\ne f g h', [1, 0]],
      [':%normal Jlx<CR>', 'a b  d\ne f  h', [1, 0]],
      [':%normal $J<CR>', 'a b c d\ne f g h', [1, 6]],
      [':%normal xJ<CR>', ' b c d\n g h', [1, 0]],
      [':%normal dd<CR>', '', [0, 0]],
      // Los tres que siguen ya daban como Vim antes del arreglo: son guardas.
      [':1,3normal dj<CR>', 'e f\ng h', [1, 0]],
      [':%normal 3J<CR>', 'a b c d e f\ng h', [1, 0]],
      [':%normal ddu<CR>', L, [3, 0]],
    ];
    for (const [keys, text, cursor] of cases) {
      const v = run(L, keys);
      expect([keys, v.text, v.cursor]).toEqual([keys, text, cursor]);
    }
  });

  it(':sort, :d y :w', () => {
    expect(run('c\na\nb', ':sort<CR>').text).toBe('a\nb\nc');
    expect(run('a\nb\nc', ':2d<CR>').text).toBe('a\nc');
    expect(run('a', ':w<CR>').message).toMatch(/no hay archivo/);
  });

  it('Esc y Backspace salen de la línea de comandos', () => {
    const v = run('a', ':s<Esc>');
    expect(v.mode).toBe('normal');
    const w = run('a', ':<BS>');
    expect(w.mode).toBe('normal');
  });

  it('un comando de línea se deshace de una vez', () => {
    const v = run('a\nb\nc', ':%normal A;<CR>');
    v.type('u');
    expect(v.text).toBe('a\nb\nc');
  });
});

describe('macros', () => {
  it('qa…q graba y @a reproduce, con conteo y @@', () => {
    const v = run('1\n2\n3\n4\n5', 'qaA.<Esc>jq');
    expect(v.text).toBe('1.\n2\n3\n4\n5');
    v.type('2@a');
    expect(v.text).toBe('1.\n2.\n3.\n4\n5');
    v.type('@@');
    expect(v.text).toBe('1.\n2.\n3.\n4.\n5');
    expect(v.recording).toBeNull();
  });

  it('@ con un registro copiado o borrado: cada salto de línea es un <C-j>, y uno por líneas termina en uno (#207)', () => {
    // Lo esperado sale de `loop.py vim` (Vim 9.1). `<NL>` baja como `j` en normal y es Enter en insertar y en `:`.
    const cases: [string, string, string, string, Pos][] = [
      ['abc\ndef\nghi', '"ayy@a', 'abc\nbc\ndef\nghi', 'insert', [1, 0]],
      ['ihola\nx\ny', '"ayyj@a', 'ihola\nhola\nx\ny', 'insert', [2, 0]],
      ['dd\nb\nc\nd', '"ayy@a', 'b\nc\nd', 'normal', [1, 0]],
      ['x\nab\ncd', '"ayy@a', '\nab\ncd', 'normal', [1, 0]],
      ['x\nab\ncd', '"ayy2@a', '\nb\ncd', 'normal', [2, 0]],
      ['x\nab\ncd', '"ayy@a@@', '\nb\ncd', 'normal', [2, 0]],
      ['x\nab', '"ayyj@a', 'x\nb', 'normal', [1, 0]],
      [':2d\nb\nc\nd', '"ayy@a', ':2d\nc\nd', 'normal', [1, 0]],
      ['/c\nb\nc\nd', '"ayy@a', '/c\nb\nc\nd', 'normal', [0, 1]],
      ['j\nb\nc', '"ayy@a', 'j\nb\nc', 'normal', [2, 0]],
      ['d\nb\nc\nd', '"ayy@a', 'c\nd', 'normal', [0, 0]],
      ['x\nab\ncd\nef', '"a2yy@a', '\nab\nb\ncd\nef', 'insert', [2, 0]],
      ['x\nab\ncd', '"ayyqbq"Ayy@a', '\nb\ncd', 'normal', [2, 0]],
      ['ab\ncd\nef', '"ayy"Ayl@a', 'ab\na\nb\ncd\nef', 'insert', [2, 0]],
      ['lv\nab\ncd\nef', '"ayy@ad', 'l\ncd\nef', 'normal', [0, 0]],
      ['Rz\nab\ncd', '"ayy@a', 'z\nz\nab\ncd', 'replace', [1, 0]],
      ['A!\nab\ncd', '"ayy@a<Esc>u', 'A!\nab\ncd', 'normal', [0, 1]],
      ['x\nab\ncd', '"ayy3@au', 'x\nab\ncd', 'normal', [0, 0]],
      // Por caracteres, el salto de línea va solo entre las líneas: `vj"ay` toma «x\na».
      ['x\nab\ncd', 'vj"ay@a', '\nab\ncd', 'insert', [1, 1]],
      ['0x\nab\ncd', 'vj"ay@a', 'x\nab\ncd', 'insert', [1, 1]],
      // El texto no es notación: «<C-j>» escrito en la línea se tipea letra por letra; un emoji es una tecla.
      ['ia<C-j>b\ncd', '"ayy@a', 'a<C-j>b\nia<C-j>b\ncd', 'insert', [1, 0]],
      ['a😀b\ncd', '"ayy@a', 'a😀b\n😀b\ncd', 'insert', [1, 0]],
    ];
    for (const [text, keys, out, mode, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, text, v.text, v.mode, v.cursor]).toEqual([keys, text, out, mode, cursor]);
    }
  });

  it('<C-j> baja como j en normal y con un operador, y es Enter en insertar y en la línea de `:`', () => {
    const cases: [string, string, string, string, Pos][] = [
      ['abc\ncd\nef', 'l<C-j>', 'abc\ncd\nef', 'normal', [1, 1]],
      ['abc\ncd\nef', 'd<C-j>', 'ef', 'normal', [0, 0]],
      ['ab\ncd', 'i<C-j><Esc>', '\nab\ncd', 'normal', [1, 0]],
      ['abc\ncd\nef', ':2<C-j>', 'abc\ncd\nef', 'normal', [1, 0]],
    ];
    for (const [text, keys, out, mode, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.mode, v.cursor]).toEqual([keys, out, mode, cursor]);
    }
  });

  it('`:s` cambia mayúsculas y minúsculas con `\\u \\U \\l \\L \\e` en el reemplazo (#207)', () => {
    // Lo esperado salió de `loop.py vim` (Vim 9.1).
    const cases: [string, string, string][] = [
      ['uno dos', ':s/\\w\\+/\\u&/g<CR>', 'Uno Dos'],
      ['uno dos', ':s/uno/\\U&x\\e-y/<CR>', 'UNOX-y dos'],
      ['UNO DOS', ':s/\\w\\+/\\L\\u&/g<CR>', 'Uno Dos'],
      ['foo_bar_baz', ':s/_\\(\\w\\)/\\u\\1/g<CR>', 'fooBarBaz'],
      ['fooBar', ':s/\\u/_\\l&/<CR>', 'foo_bar'],
      ['ab cd', ':s/\\(\\w\\+\\) \\(\\w\\+\\)/\\U\\1\\E \\u\\2/<CR>', 'AB Cd'],
      // `\u` espera al primer carácter que haya, aunque el grupo venga vacío.
      ['uno', ':s/\\(x*\\)uno/\\u\\1ab/<CR>', 'Ab'],
      // `ß` no tiene una mayúscula de un solo carácter: queda igual.
      ['ñu ßa', ':s/.*/\\U&/<CR>', 'ÑU ßA'],
      // Cada coincidencia parte de cero.
      ['a b', ':s/\\w/&\\U/g<CR>', 'a b'],
      ['uno\ndos', ':s/\\w\\+/\\u&/<CR>j&', 'Uno\nDos'],
      ['uno dos', ':s/uno/\\u&/<CR>:s/dos/\\U~/<CR>', 'Uno DOS'],
      ['uno dos', ':s/uno /\\u\\r/<CR>', '\ndos'],
      ['uno', ':s/uno/\\u\\e&/<CR>', 'uno'],
    ];
    for (const [text, keys, out] of cases) expect([keys, run(text, keys).text]).toEqual([keys, out]);
  });

  it('el patrón de `:s` y `:g` termina donde termina en Vim, con `\\` o `[/]` adentro (#207)', () => {
    // Lo esperado salió de `loop.py vim` (Vim 9.1).
    const cases: [string, string, string][] = [
      ['a\\b', ':s/a\\\\/x/<CR>', 'xb'],
      ['a a', ':s/a/x\\\\/g<CR>', 'x\\ x\\'],
      ['a/b', ':s/[/]/-/<CR>', 'a-b'],
      ['a/b', ':s/[^/]/x/g<CR>', 'x/x'],
      ['a/b]', ':s/[]/]/x/g<CR>', 'axbx'],
      ['a/b\nc', ':g/[/]/d<CR>', 'c'],
      ['a\\b\nc', ':g/\\\\/s//-/<CR>', 'a-b\nc'],
      ['a/b\nx', ':s/[/]/-/|2d<CR>', 'a-b'],
      ['a/b\nx', ':s/a\\/b/c\\/d/<CR>', 'c/d\nx'],
      // Con otro delimitador, la barra queda: `\+` sigue siendo «uno o más».
      ['aab', ':s+a\\+b+x+<CR>', 'x'],
      ['a?b', ':s?a\\?b?x?<CR>', 'x'],
      // Un patrón que no compila es un error: lo que sigue al `|` no corre.
      ['ab\ncd', ':s/\\+a/y/|2d<CR>', 'ab\ncd'],
      ['a b', ':s&a&\\&&<CR>', '& b'],
      // Una dirección sí corta en la `/` de adentro de `[]`: es un error y no toca nada.
      ['a/b\nc', ':/[/]b/d<CR>', 'a/b\nc'],
    ];
    for (const [text, keys, out] of cases) expect([keys, run(text, keys).text]).toEqual([keys, out]);
  });

  it('una búsqueda lleva desplazamiento, `n` lo repite y `;` encadena otra (#207)', () => {
    // Lo esperado salió de `loop.py vim` (Vim 9.1).
    const text = 'foo(bar, baz)\n  x foo\n\nbar foo baz';
    const cases: [string, Pos, string, string, Pos][] = [
      ['al final de lo encontrado', [0, 0], '/ba./e<CR>', text, [0, 6]],
      ['`n` también', [0, 0], '/ba./e<CR>n', text, [0, 11]],
      ['e+1', [0, 0], '/bar/e+1<CR>x', 'foo(bar baz)\n  x foo\n\nbar foo baz', [0, 7]],
      ['s-1 no se queda pegada', [0, 0], '/ba./s-1<CR>nn', text, [2, 0]],
      ['una línea más abajo', [0, 4], '/foo/+1<CR>', text, [2, 0]],
      ['hacia atrás', [3, 9], '?foo?e<CR>', text, [3, 6]],
      ['con un operador, `e` incluye la letra', [0, 0], 'd/bar/e<CR>', ', baz)\n  x foo\n\nbar foo baz', [0, 0]],
      ['y las líneas van enteras', [0, 4], 'd/foo/+0<CR>', '\nbar foo baz', [0, 0]],
      ['sin patrón, el de antes', [0, 0], '/ba.<CR>//e<CR>', text, [0, 6]],
      ['`//` quita el desplazamiento', [0, 0], '/ba./e<CR>//<CR>', text, [0, 9]],
      ['encadenada', [0, 0], '/x/;/foo/e<CR>', text, [1, 6]],
      ['`n` después de una cadena repite la segunda', [0, 0], '/x/;/foo/e<CR>n', text, [3, 6]],
      ['un `;` sin otra búsqueda es un error', [0, 0], 'd/bar/;x<CR>', text, [0, 0]],
      ['`n` no se queda en el borde del texto', [0, 0], '/baz/e+1<CR>nn', text, [0, 12]],
      ['en visual', [0, 0], 'v/bar/e<CR>d', ', baz)\n  x foo\n\nbar foo baz', [0, 0]],
      ['en una macro', [0, 0], 'qa/foo/e<CR>xq@a', 'fo(bar, baz)\n  x fo\n\nbar foo baz', [1, 5]],
      ['`:s` lo conserva', [0, 0], '/ba./e<CR>:s/foo/uno/<CR>n', 'uno(bar, baz)\n  x foo\n\nbar foo baz', [1, 6]],
      ['y una dirección de `:` lo deja', [0, 0], ':/foo/+1<CR>gg3ln', text, [2, 0]],
      ['con `/` escapada', [0, 0], '/a[/]\\|az/e<CR>', text, [0, 11]],
    ];
    for (const [name, cursor, keys, out, at] of cases) {
      const v = run(text, keys, cursor);
      expect([name, v.text, v.cursor]).toEqual([name, out, at]);
    }
    // `.` la repite entera.
    expect(run('foo bar baz bar!', 'd/bar/e<CR>.').text).toBe('!');
  });

  it('la línea de comandos se corrige, trae lo escrito antes y pega registros (#207)', () => {
    // Lo esperado salió de `loop.py vim` (Vim 9.1).
    const text = 'foo.bar uno\nuno-dos foo\nbar a/b';
    const cases: [string, Pos, string, string, Pos][] = [
      ['↑ repite el último', [0, 0], ':s/o/0<CR>:<Up><CR>', 'f00.bar uno\nuno-dos foo\nbar a/b', [0, 0]],
      ['↑ busca lo que empieza igual', [0, 0], ':s/o/0<CR>:2<CR>:s<Up><CR>', 'f0o.bar uno\nun0-dos foo\nbar a/b', [1, 0]],
      ['<C-p> no mira cómo empieza', [0, 0], ':s/o/0<CR>:2<CR>:s<C-p><CR>x', 'f0o.bar uno\nno-dos foo\nbar a/b', [1, 0]],
      ['↓ vuelve a lo que se escribía', [0, 0], ':2<CR>:3<Up><C-p><Down><CR>x', 'foo.bar uno\nuno-dos foo\nar a/b', [2, 0]],
      ['lo que se dejó con Esc también', [0, 0], ':s/foo/x<Esc>:<Up><CR>', 'x.bar uno\nuno-dos foo\nbar a/b', [0, 0]],
      ['las búsquedas van aparte', [0, 0], '/dos<CR>:1<CR>/<Up><CR>x', 'foo.bar uno\nuno-os foo\nbar a/b', [1, 4]],
      ['con el otro signo', [0, 0], '?a/b<CR>gg/<Up><CR>x', 'foo.bar uno\nuno-dos foo\nbar /b', [2, 4]],
      ['`*` y `:s` dejan su patrón', [0, 8], '*:s/dos/2<CR>gg/<Up><Up><CR>x', 'foo.bar no\nuno-2 foo\nbar a/b', [0, 8]],
      ['corregir en medio', [0, 0], ':s/fo/x<Left><Left>o<C-e>y<CR>', 'xy.bar uno\nuno-dos foo\nbar a/b', [0, 0]],
      ['al principio', [0, 0], ':s/o/0<C-b>2<CR>', 'foo.bar uno\nun0-dos foo\nbar a/b', [1, 0]],
      ['<C-w> y <C-u>', [0, 0], ':s/foo/uno dos<C-w>x<Esc>:zz<C-u><Up><CR>', 'uno x.bar uno\nuno-dos foo\nbar a/b', [0, 0]],
      ['Supr al final borra hacia atrás', [0, 0], ':s/foo/xy<Del><CR>', 'x.bar uno\nuno-dos foo\nbar a/b', [0, 0]],
      ['la palabra bajo el cursor', [0, 8], ':%s/<C-r><C-w>/1/<CR>', 'foo.bar 1\n1-dos foo\nbar a/b', [1, 0]],
      ['y todo hasta los blancos', [1, 5], ':s/<C-r><C-a>/1/<CR>', 'foo.bar uno\n1 foo\nbar a/b', [1, 0]],
      ['un registro', [0, 0], 'yiwj:s/dos/<C-r>"/<CR>', 'foo.bar uno\nuno-foo foo\nbar a/b', [1, 0]],
      ['una línea entera parte la línea', [2, 0], 'yyk:s#dos#<C-r>"#<CR>', 'foo.bar uno\nuno-bar a/b\n foo\nbar a/b', [2, 1]],
      ['la última búsqueda', [0, 0], '/dos<CR>:s/<C-r>//2/<CR>', 'foo.bar uno\nuno-2 foo\nbar a/b', [1, 0]],
      ['el espacio del final cuenta', [2, 0], ':s/a\\/b/a, <CR>', 'foo.bar uno\nuno-dos foo\nbar a, ', [2, 0]],
    ];
    for (const [name, cursor, keys, out, at] of cases) {
      const v = run(text, keys, cursor);
      expect([name, v.text, v.cursor]).toEqual([name, out, at]);
    }
    // Pegar lo mismo una y otra vez no la hace crecer sin fin.
    const v = run('x'.repeat(4000), 'yy:<C-r>"<C-r>"<C-r>"<C-r>"');
    expect(v.cmdline.length).toBeLessThanOrEqual(10_000);
  });

  it('<C-m> es Enter y <C-h> es Backspace en todos los modos, y <C-i> es Tab al insertar (#207)', () => {
    // Lo esperado salió de `loop.py vim … --set ai --set et --set sw=4 --set ts=4 --set backspace=indent,eol,start`.
    const cases: [string, string, string, Pos][] = [
      ['abc de', 'lr<C-m>', 'a\nc de', [1, 0]],
      ['abc', 'A<C-m>x<Esc>', 'abc\nx', [1, 0]],
      ['ab\n  cd', '<C-m>x', 'ab\n  d', [1, 2]],
      ['ab\ncd ef', '/ef<C-m>x', 'ab\ncd f', [1, 3]],
      ['ab\ncd\nef', ':2x<C-h><C-m>x', 'ab\nd\nef', [1, 0]],
      ['abc', 'A<C-h><C-h>x<Esc>', 'ax', [0, 1]],
      ['abc', 'R12<C-h><C-h>x<Esc>', 'xbc', [0, 0]],
      ['abc', 'll<C-h>x', 'ac', [0, 1]],
      ['abc', 'lld<C-h>', 'ac', [0, 1]],
      ['abc', 'vll<C-h>d', 'c', [0, 0]],
      ['abcd', 'A<C-i>x<Esc>', 'abcd    x', [0, 8]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, out, cursor, 'normal']);
    }
  });

  it('una macro se graba en el mismo registro que usan y y p: se pega, se agrega y se vuelve a correr (#207)', () => {
    // Lo esperado salió de `loop.py vim … --set ai --set et --set sw=4 --set backspace=indent,eol,start` (Vim 9.1).
    const cases: [string, string, string, Pos][] = [
      ['uno dos\ntres', 'qaA!<Esc>qo<Esc>"ap', 'uno dos!\nA!\x1b\ntres', [1, 2]],
      ['uno dos', 'qa:s/u/é/<CR>qo<Esc>"ap', 'éno dos\n:s/u/é/\r', [1, 7]],
      ['uno dos', 'qaix<BS><C-w>y<Esc>qo<Esc>"ap', 'yuno dos\nix\x80kb\x17y\x1b', [1, 7]],
      // `<C-r>a` la escribe como si se tecleara: el Esc de la macro termina de insertar.
      ['uno dos\ntres', 'qaA!<Esc>qo<C-r>a<Esc>', 'uno dos!\nA!\ntres', [1, 1]],
      // Copiar en el registro reemplaza la macro, y grabar reemplaza lo copiado.
      ['uno dos', 'qaxq"ayl@a', 'no dos', [0, 0]],
      ['uno dos', '"aylqaxq"ap', 'nxo dos', [0, 1]],
      // Con mayúscula se agrega.
      ['uno dos\ntres', 'qaA!<Esc>qqAjquu@a', 'uno dos!\ntres', [1, 3]],
      ['uno dos\ntres', '"ayyqAxq"ap', 'no dos\nuno dosx\ntres', [1, 0]],
      ['uno dos\ntres', 'qaxqqAlxq0j@a', 'n dos\nrs', [1, 1]],
      // Corregir la macro como texto: se pega, se cambia, se copia de vuelta y se corre.
      ['ab\ncd', 'qaA!<Esc>qGo<Esc>"ap0rI0"ay$gg@a', '!ab!\ncd\nI!\x1b', [0, 0]],
      ['uno dos', 'q0xq@0', 'o dos', [0, 0]],
      ['uno dos', 'q1xq@1', 'o dos', [0, 0]],
      ['uno dos', 'qaxq@A', 'o dos', [0, 0]],
      ['uno dos', 'qaxq"Ap', 'nxo dos', [0, 1]],
      // `""` es el registro de lo último que se copió: si se graba en él, `p` pega la macro.
      ['uno dos\ntres', '"ayyqajqp', 'uno dos\ntjres', [1, 1]],
      // Sin nada copiado ni borrado antes, `""` lee `"0` (`y_previous` vacío en Vim): `q"` graba ahí y `p` o `@"` la usan.
      ['uno dos\ntres', 'q"ix<Esc>qp', 'xix\x1buno dos\ntres', [0, 3]],
      ['uno dos\ntres', 'q"ix<Esc>q@"', 'xxuno dos\ntres', [0, 0]],
      ['uno dos\ntres', 'q"Ax<Esc>qo<Esc>p', 'uno dosx\nAx\x1b\ntres', [1, 2]],
      ['uno dos\ntres', '"_xq"iy<Esc>qp', 'yiy\x1bno dos\ntres', [0, 3]],
      // Con algo borrado antes, `""` sigue siendo eso.
      ['uno dos\ntres', 'xq"iy<Esc>qp', 'yuno dos\ntres', [0, 1]],
      ['uno dos\ntres', 'ddq"ix<Esc>qp', 'xtres\nuno dos', [1, 0]],
      ['uno dos\ntres', 'q"ix<Esc>qqaxq@"', 'no dos\ntres', [0, 0]],
      // Con `<C-r>a`, el primer comando que falla corta el resto.
      ['uno dos', 'qaix<Esc>fzxqA<C-r>a<Esc>', 'uno dosix', [0, 8]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, v.text, v.cursor, v.mode]).toEqual([keys, out, cursor, 'normal']);
    }
  });

  it('un registro que se trae a sí mismo con <C-r> se corta en vez de colgar la página (#207)', () => {
    // Vim no termina nunca aquí.
    const v = run('uno', 'qaA<C-r>a<Esc>q@a');
    expect(v.text.length).toBeLessThan(100);
    v.type('<Esc>uix<Esc>');
    expect(v.mode).toBe('normal');
  });

  it('una tecla que no completa ningún comando corta la macro, como en Vim (#207)', () => {
    // «dqx»: `dq` no es nada, y la `x` que sigue ya no corre.
    expect(run('dqx dos', '"ay3l@a').text).toBe('dqx dos');
    // Cancelar con Esc o Ctrl+c no es un error: la macro sigue.
    for (const cancel of ['d<Esc>', 'd<C-c>', '"<Esc>', 'f<Esc>', '2d<Esc>', 'di<Esc>']) {
      expect([cancel, run('uno\ndos', `qa${cancel}xq@a`).text]).toEqual([cancel, 'o\ndos']);
    }
  });

  it('una macro se detiene cuando falla un movimiento (así 999@a termina al final del archivo)', () => {
    expect(run('a\nb', 'qaA.<Esc>jq5@a').text).toBe('a.\nb.');
    expect(run('ax1\nax2\ny', 'qa0fxxjq9@a').text).toBe('a1\na2\ny');
    // Al grabar, lo que sigue a la búsqueda fallida se tipea igual; al reproducir, la macro se corta ahí.
    expect(run('uno\ndos', 'qa/zzz<CR>A!<Esc>qu@a').text).toBe('uno\ndos');
  });

  it('cada @a (y cada :normal) se deshace de una vez, con su conteo, como en Vim', () => {
    // Lo esperado salió de `loop.py vim` (Vim de verdad, con feedkeys).
    const casos: [string, string, string, Pos][] = [
      ['abcdef', 'qaxxq@au', 'cdef', [0, 0]],
      ['abcdef', 'qaxxq@auu', 'bcdef', [0, 0]],
      ['abcdefgh', 'qaxxq2@au', 'cdefgh', [0, 0]],
      ['abcdefgh', 'qaxxq@a@@u', 'efgh', [0, 0]],
      ['abcdef', 'qaxq3@auu', 'abcdef', [0, 0]],
      ['abcdef', 'qaxq@au<C-r>', 'cdef', [0, 0]],
      ['one two three', 'qawxq@au', 'one wo three', [0, 7]],
      ['abc\ndef\nghi', 'qajxq@au', 'abc\nef\nghi', [2, 0]],
      ['abc def', 'qaxwxq0@au', 'bc ef', [0, 0]],
      // Una macro que termina en insertar: el `<Esc>` cierra el mismo paso.
      ['xxiZ\nabcdef', '"ay$j0@a<Esc>u', 'xxiZ\nabcdef', [1, 0]],
      // Una macro con `u` adentro: su `u` es un paso, y lo que cambia después, otro solo.
      ['abcdefgh', 'xqauxxq@a', 'defgh', [0, 0]],
      ['abcdefgh', 'xqauxxq@au', 'bcdefgh', [0, 0]],
      ['abcdefgh', 'xqauxxq@au<C-r>', 'defgh', [0, 0]],
      ['abcdefgh', 'xxqauxq@au', 'bcdefgh', [0, 0]],
      ['abcdefgh', 'xxqauxq@auu', 'abcdefgh', [0, 0]],
      ['abcdefgh', 'xxqauq@au', 'abcdefgh', [0, 0]],
      ['abcdefgh', 'xqaxuq@au', 'abcdefgh', [0, 0]],
      // `<C-r>` adentro también corta el paso, también en una macro anidada.
      ['abcdefgh', 'xqau<C-r>xq@au', 'cdefgh', [0, 0]],
      ['abcdefgh', 'xxqauu<C-r>xq@au', 'bcdefgh', [0, 0]],
      ['abcdefghijkl', 'xqau<C-r>xq2@au', 'defghijkl', [0, 0]],
      ['abcdefghijkl', 'xqau<C-r>xq@a@@u', 'defghijkl', [0, 0]],
      ['abcdefghijkl', 'xxqbu<C-r>xqqa@bq@au', 'efghijkl', [0, 0]],
      ['abcdefghijkl', 'xxqbuqqa@b<C-r>xq@au', 'cdefghijkl', [0, 0]],
      ['abcdefghijkl', 'xxqauu<C-r><C-r>xq@au', 'defghijkl', [0, 0]],
      ['abcdefghijkl', 'xxqbuxqqa@bxq@au', 'cdefghijkl', [0, 0]],
      // `:normal u` deshace de verdad, también dentro de una macro.
      ['abcdefgh', 'xqa:norm u<CR>xq@au', 'abcdefgh', [0, 0]],
      ['abcdefgh', 'xqa:norm u<CR>xq@auu', 'abcdefgh', [0, 0]],
      ['abcdefghijkl', 'xxqa:norm uu<CR>xq@au', 'abcdefghijkl', [0, 0]],
      ['abcdef', 'x:norm u<CR>u', 'abcdef', [0, 0]],
      ['abcdef', 'xx:norm ux<CR>u', 'bcdef', [0, 0]],
      ['abcdef', 'xx:norm ux<CR>uu', 'abcdef', [0, 0]],
      ['abcdef', 'xx:norm u<CR><C-r>', 'cdef', [0, 0]],
    ];
    for (const [texto, teclas, esperado, cursor] of casos) {
      const v = run(texto, teclas);
      expect([teclas, v.text, v.cursor]).toEqual([teclas, esperado, cursor]);
    }
  });

  it('dentro de @a o :normal, un `u` deshace de una vez todo lo que cambió desde el último corte, como en Vim', () => {
    // Vim no corta el deshacer mientras corre un registro: los cambios de la macro hasta su `u` son un solo paso. Lo
    // esperado salió de `loop.py vim abcdefghijkl TECLAS` (Vim de verdad, con feedkeys).
    const casos: [string, string, Pos][] = [
      ['xqaxxuuxq@a', 'cdefghijkl', [0, 0]],
      ['xqaxxuuxq@au', 'bcdefghijkl', [0, 0]],
      ['xqaxxuuxq@auu', 'abcdefghijkl', [0, 0]],
      ['xqaxxuuxq@au<C-r>', 'cdefghijkl', [0, 0]],
      ['xqaxxuq@a', 'cdefghijkl', [0, 0]],
      ['xqaxxuq@au', 'bcdefghijkl', [0, 0]],
      ['xxqaxxuq2@a', 'defghijkl', [0, 0]],
      ['xqbxxuqqa@bq@a', 'cdefghijkl', [0, 0]],
      ['xqbxxuqqax@bq@a', 'defghijkl', [0, 0]],
      ['x:norm xxu<CR>', 'bcdefghijkl', [0, 0]],
      ['x:norm xxu<CR>u', 'abcdefghijkl', [0, 0]],
      ['xqaxxu<C-r>q@a', 'fghijkl', [0, 0]],
      ['xqaxxu<C-r>q@au', 'defghijkl', [0, 0]],
      ['xqaxxuxxuq@a', 'defghijkl', [0, 0]],
      ['xqaxxuxxuq@au', 'cdefghijkl', [0, 0]],
      ['xqaAzz<Esc>xuq@a', 'bcdefghijklzz', [0, 12]],
      // Sin nada que rehacer (o deshacer), Vim corta la macro: el `u` que seguía no corre.
      ['qa0xx<C-r>uxq@a', 'efghijkl', [0, 0]],
      ['qa0xx<C-r>uxq@a0x', 'fghijkl', [0, 0]],
      [':norm ux<CR>', 'abcdefghijkl', [0, 0]],
      ['xqa<C-r>xq@a', 'cdefghijkl', [0, 0]],
      ['qaxq:norm uux<CR>', 'abcdefghijkl', [0, 0]],
      // Con cambios sin cortar, Vim deshace solo ese bloque aunque el `u` traiga cuenta.
      [':norm xx3ux<CR>', 'bcdefghijkl', [0, 0]],
      ['xxx:norm xx2ux<CR>', 'efghijkl', [0, 0]],
      ['xxx:norm xx2ux<CR>u', 'defghijkl', [0, 0]],
      ['xxx:norm xx2u2ux<CR>', 'cdefghijkl', [0, 0]],
      ['xxxqaxx2u2uxq@a', 'bcdefghijkl', [0, 0]],
      ['qaxxxx2uq@a', 'cdefghijkl', [0, 0]],
      ['qaxxxx2uq@au', 'bcdefghijkl', [0, 0]],
      ['xqaxx3uxq@a', 'cdefghijkl', [0, 0]],
      ['xxqax2uxq@a', 'defghijkl', [0, 0]],
    ];
    for (const [teclas, esperado, cursor] of casos) {
      const v = run('abcdefghijkl', teclas);
      expect([teclas, v.text, v.cursor]).toEqual([teclas, esperado, cursor]);
    }
    // `:g` también: cada línea deshace solo sus dos `x`.
    expect(run('abcd\nefgh\nijkl\nmnop', ':g/./normal xx2ux<CR>').text).toBe('bcd\nefgh\nijkl\nmnop');
  });

  it('con la pila de deshacer en su tope de 500, @a también se deshace de una vez', () => {
    // Lo esperado salió de `loop.py vim abcdef` con las mismas teclas: `cdef` y las 501 `x` [0, 0].
    const v = run('abcdef', 'Ax<Esc>'.repeat(501) + '0qaxxq@au');
    expect([v.text, v.cursor]).toEqual(['cdef' + 'x'.repeat(501), [0, 0]]);
  });

  it('muestra que está grabando', () => {
    const v = run('a', 'qb');
    expect(v.recording).toBe('b');
    expect(v.message).toMatch(/grabando @b/);
  });
});

describe('r<CR> parte la línea y `.` sin un cambio antes falla (#207)', () => {
  // Lo esperado sale de `loop.py vim … --set ai` (Vim 9.1): el motor sangra siempre, como `autoindent`.
  it('r<CR> y r<C-j> cambian los caracteres por un solo salto de línea, con la sangría de la línea', () => {
    const cases: [string, string, string, Pos][] = [
      ['abcd', 'lr<CR>', 'a\ncd', [1, 0]],
      ['abcd', 'lr<C-j>', 'a\ncd', [1, 0]],
      ['ab cd', '2lr<CR>', 'ab\ncd', [1, 0]],
      ['ab  cd', '2lr<CR>', 'ab\ncd', [1, 0]],
      ['ab cd', '2l2r<CR>', 'ab\nd', [1, 0]],
      ['abcd', 'l9r<CR>', 'abcd', [0, 1]],
      ['abcd', '$r<CR>', 'abc\n', [1, 0]],
      ['x', 'r<CR>', '\n', [1, 0]],
      ['  abcd', '3lr<CR>', '  a\n  cd', [1, 1]],
      ['  ab  cd', '5lr<CR>', '  ab \n  cd', [1, 1]],
      ['  abcd', '2lr<CR>', '  \n  bcd', [1, 1]],
      ['  ', 'lr<CR>', ' \n', [1, 0]],
      ['a😀b', 'lr<CR>', 'a\nb', [1, 0]],
      ['😀😀b', '2r<CR>', '\nb', [1, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, text, v.text, v.mode, v.cursor]).toEqual([keys, text, out, 'normal', cursor]);
    }
  });

  it('r<CR> se deshace de una vez, se repite con `.` y queda en una macro', () => {
    const cases: [string, string, string, Pos][] = [
      ['abcd', 'lr<CR>u', 'abcd', [0, 1]],
      ['abcd', 'lr<CR>uu', 'abcd', [0, 1]],
      ['abcd', 'lr<CR>u<C-r>', 'a\ncd', [0, 0]],
      ['abcd', 'ix<C-o>r<CR>y<Esc>', 'x\nybcd', [1, 0]],
      ['  abcd', '2lr<CR>ix<Esc>', '  \n x bcd', [1, 1]],
      ['abcd', 'lr<CR>.', 'a\n\nd', [2, 0]],
      ['ab\ncd', 'lr<CR>k.', '\n\n\ncd', [1, 0]],
      ['abcd', 'lr<CR>3.', 'a\ncd', [1, 0]],
      ['abcd', 'lr<CR>`[', 'a\ncd', [0, 0]],
      ['abcd', 'lr<CR>`]', 'a\ncd', [1, 0]],
      ['  abcd', '3lr<CR>`]', '  a\n  cd', [1, 2]],
      ['abcd\nef', 'Gix<Esc>ggr<CR>giy<Esc>', '\nybcd\nxef', [1, 0]],
      ['  abcd', '3lr<CR>gix<Esc>', '  a\n  xcd', [1, 2]],
      ['abcd\nef', 'lr<CR>G`^', 'a\ncd\nef', [1, 0]],
      ['ab\ncd\nef', 'lr<CR>jjdd', 'a\n\ncd', [2, 0]],
      ['abcd', 'qalr<CR>q@a', 'a\nc\n', [2, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, text, v.text, v.mode, v.cursor]).toEqual([keys, text, out, 'normal', cursor]);
    }
  });

  it('`.` sin un cambio antes falla: corta la macro, pero lo tecleado sigue', () => {
    const cases: [string, string, string, Pos][] = [
      ['.x\nabc', '"ay$j@a', '.x\nabc', [1, 0]],
      ['ab\ncd', '.x', 'b\ncd', [0, 0]],
      ['ab\ncd', '3.x', 'b\ncd', [0, 0]],
      ['ab\ncd', 'qa.jxq@a', 'ab\n', [1, 0]],
    ];
    for (const [text, keys, out, cursor] of cases) {
      const v = run(text, keys);
      expect([keys, text, v.text, v.mode, v.cursor]).toEqual([keys, text, out, 'normal', cursor]);
    }
  });
});

describe('robustez', () => {
  it('ninguna secuencia de teclas lo rompe y el cursor queda dentro del texto', () => {
    const alphabet = [
      ...'hjklwbeWBE0^$GgfFtT;,%{}xXdcyp PuJr~iaIAoOvV.nN*/?:qm@"<>123',
      'Esc', 'CR', 'BS', 'C-r', 'C-a', 'C-w', 'Tab', 'Left', 'Down',
    ];
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    for (let round = 0; round < 300; round++) {
      const v = new Vim('fn main() {\n    let x = "hola";\n\n    println!("{}", x);\n}', [1, 4]);
      for (let i = 0; i < 80; i++) {
        v.feed(alphabet[Math.floor(rand() * alphabet.length)]);
        const [r, c] = v.cursor;
        expect(v.lines.length).toBeGreaterThan(0);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThan(v.lines.length);
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(v.lines[r].length);
      }
    }
  });
});

describe('el operador = todavía no sangra (#207)', () => {
  it.each(['gg=G', '==', '=ip', '3==', 'V=', 'vj=', '<C-v>j=', '=/x<CR>'])('%s lo dice y no toca el texto', (keys) => {
    const v = run('if (a) {\nxb;\n}', keys);
    expect(v.text).toBe('if (a) {\nxb;\n}');
    expect(v.mode).toBe('normal');
    expect(v.message).toMatch(/«=» todavía no ordena la sangría/);
  });
});

describe('g? (rot13), comparado con Vim 9.1 (#207)', () => {
  // Cada fila salió de `loop.py vim`: texto, teclas, cursor de partida, texto final, cursor y modo. Rot13 solo corre las
  // letras ASCII («ÁÉ» y «Ñandú» quedan como están), y va por el mismo camino que `g~`: `g??`, `g?g?`, cuenta,
  // objetos de texto, visual, bloque, `.`, `u` y las marcas `[` y `]`.
  const cases: [string, string, Pos, string, Pos, string][] = [
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g??', [0, 0], 'Uryyb Jbeyq nop\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?g?', [0, 6], 'Uryyb Jbeyq nop\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'wg?w', [0, 0], 'Hello Jbeyq abc\nZebra xyz 123 ÁÉ', [0, 6], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?$', [0, 3], 'Helyb Jbeyq nop\nZebra xyz 123 ÁÉ', [0, 3], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '2g??', [0, 0], 'Uryyb Jbeyq nop\nMroen klm 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?j', [0, 4], 'Uryyb Jbeyq nop\nMroen klm 123 ÁÉ', [0, 4], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'vjg?', [0, 0], 'Uryyb Jbeyq nop\nMebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'Vg?', [0, 5], 'Uryyb Jbeyq nop\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'lvlg?', [0, 0], 'Hrylo World abc\nZebra xyz 123 ÁÉ', [0, 1], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'l<C-v>jlg?', [0, 0], 'Hrylo World abc\nZrora xyz 123 ÁÉ', [0, 1], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?wu', [0, 0], 'Hello World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?ww.', [0, 0], 'Uryyb Jbeyq abc\nZebra xyz 123 ÁÉ', [0, 6], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'wg?iw', [0, 0], 'Hello Jbeyq abc\nZebra xyz 123 ÁÉ', [0, 6], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '$g?b', [0, 0], 'Hello World noc\nZebra xyz 123 ÁÉ', [0, 12], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g??j.', [0, 0], 'Uryyb Jbeyq nop\nMroen klm 123 ÁÉ', [1, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '3g?l', [0, 0], 'Urylo World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?3l', [0, 0], 'Urylo World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'jg??', [0, 0], 'Hello World abc\nMroen klm 123 ÁÉ', [1, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'jg??', [1, 7], 'Hello World abc\nMroen klm 123 ÁÉ', [1, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g??g??', [0, 0], 'Hello World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '0g?h', [0, 0], 'Uello World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'j0g?h', [0, 0], 'Hello World abc\nMroen klm 123 ÁÉ', [1, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'j0g?0', [0, 0], 'Hello World abc\nMroen klm 123 ÁÉ', [1, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?Gu', [0, 3], 'Hello World abc\nZebra xyz 123 ÁÉ', [0, 3], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'vjg?u', [0, 2], 'Hello World abc\nZebra xyz 123 ÁÉ', [0, 2], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'Vjg?.', [0, 0], 'Hello World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'vllg?w.', [0, 0], 'Urylo Jbeld abc\nZebra xyz 123 ÁÉ', [0, 6], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?2g?', [0, 0], 'Uryyb Jbeyq nop\nMroen klm 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '2g?g?', [0, 0], 'Uryyb Jbeyq nop\nMroen klm 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?ap', [0, 3], 'Uryyb Jbeyq nop\nMroen klm 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'kVg?', [1, 3], 'Uryyb Jbeyq nop\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'Vkg?', [1, 3], 'Uryyb Jbeyq nop\nMroen klm 123 ÁÉ', [0, 3], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'vkg?', [1, 3], 'Helyb Jbeyq nop\nMroea xyz 123 ÁÉ', [0, 3], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '<C-v>j$g?', [0, 4], 'Hellb Jbeyq nop\nZebrn klm 123 ÁÉ', [0, 4], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '<C-v>jlg?u<C-r>', [0, 1], 'Hrylo World abc\nZrora xyz 123 ÁÉ', [0, 1], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', '<C-v>jlg?w.', [0, 1], 'Hrylo Jbrld abc\nZrora klz 123 ÁÉ', [0, 6], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?wg?w', [0, 0], 'Hello World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?wgv', [0, 0], 'Uryyb World abc\nZebra xyz 123 ÁÉ', [0, 0], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?e`[', [0, 6], 'Hello Jbeyq abc\nZebra xyz 123 ÁÉ', [0, 6], 'normal'],
    ['Hello World abc\nZebra xyz 123 ÁÉ', 'g?e`]', [0, 6], 'Hello Jbeyq abc\nZebra xyz 123 ÁÉ', [0, 10], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'g??', [0, 0], '  Ñnaqú 😀 Zm\nnop\n\nQRS', [0, 0], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'g?$', [0, 0], '  Ñnaqú 😀 Zm\nnop\n\nQRS', [0, 0], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'wg?w', [0, 0], '  Ñnaqú 😀 Mz\nnop\n\nQRS', [0, 2], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'fMg?l', [0, 0], '  Ñandú 😀 Zz\nnop\n\nQRS', [0, 11], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'g?G', [0, 0], '  Ñnaqú 😀 Zm\nabc\n\nDEF', [0, 0], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'f😀g?l', [0, 0], '  Ñandú 😀 Mz\nnop\n\nQRS', [0, 8], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', '<C-v>jjjg?', [0, 2], '  Ñandú 😀 Mz\nnoc\n\nQRF', [0, 2], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'Gg??u', [0, 0], '  Ñandú 😀 Mz\nnop\n\nQRS', [3, 0], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', 'jjg??', [0, 0], '  Ñandú 😀 Mz\nnop\n\nQRS', [2, 0], 'normal'],
    ['  Ñandú 😀 Mz\nnop\n\nQRS', '3g??', [0, 0], '  Ñnaqú 😀 Zm\nabc\n\nQRS', [0, 0], 'normal'],
    ['abc', '"ag?w"ap', [0, 0], 'nop', [0, 0], 'normal'],
    ['ABC xyz', 'g?wP', [0, 0], 'NOP xyz', [0, 0], 'normal'],
    ['abc', 'yyg??p', [0, 0], 'nop\nabc', [1, 0], 'normal'],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor, mode) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, mode]);
  });

  it('rot13 dos veces deja el texto como estaba', () => {
    expect(run('Hola, Mundo 42', 'g??').text).toBe('Ubyn, Zhaqb 42');
    expect(run('Hola, Mundo 42', 'g??g??').text).toBe('Hola, Mundo 42');
  });
});

describe('gn y gN, comparados con Vim 9.1 (#207)', () => {
  // Cada fila salió de `loop.py vim`: texto, teclas, cursor de partida, texto final, cursor y modo. `gn` selecciona la
  // próxima coincidencia de la última búsqueda (la que tiene el cursor encima, si la hay) y `gN` la anterior; con una
  // selección, la agrandan hasta ella. Con un operador la toman entera, y `.` repite con la siguiente: `cgn` y `.` es
  // «buscar y cambiar una por una». La `o` del final muestra dónde quedó el ancla. Esc deja como columna deseada la
  // del cursor (`nv_esc`), y una `v` o una `V` forzada no cambia la coincidencia.
  const cases: [string, string, Pos, string, Pos, string][] = [
    ['foo bar foo\nbaz foo qux', '/foo<CR>gn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 10], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 8], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>0gn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>0gno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>0lgn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>0lgno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>0fbgn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 10], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>0fbgno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 8], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>G$gn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>G$gno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0gN', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0gNo', [0, 0], 'foo bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0lgN', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0lgNo', [0, 0], 'foo bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg02gn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 10], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg03gno', [0, 0], 'foo bar foo\nbaz foo qux', [1, 4], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>G$2gN', [0, 0], 'foo bar foo\nbaz foo qux', [0, 8], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0gngn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 10], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0gngno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbvgn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 10], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbvgno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 4], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbvgN', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbvgNo', [0, 0], 'foo bar foo\nbaz foo qux', [0, 4], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbvhgn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 8], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbvhgno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 4], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0Vgn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0Vgno', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0<C-v>jgn', [0, 0], 'foo bar foo\nbaz foo qux', [1, 6], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0gnd', [0, 0], ' bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0dgn', [0, 0], ' bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0dgn.', [0, 0], ' bar \nbaz foo qux', [0, 4], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0d2gn', [0, 0], 'foo bar \nbaz foo qux', [0, 7], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbdgN', [0, 0], ' bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0cgnX<Esc>', [0, 0], 'X bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0cgnX<Esc>.', [0, 0], 'X bar X\nbaz foo qux', [0, 6], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0cgnX<Esc>..', [0, 0], 'X bar X\nbaz X qux', [1, 4], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0cgnX<Esc>...', [0, 0], 'X bar X\nbaz X qux', [1, 4], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0cgnX<Esc>n.', [0, 0], 'X bar X\nbaz foo qux', [0, 6], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0cgnX<Esc>u', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>G$cgNX<Esc>.', [0, 0], 'foo bar X\nbaz X qux', [0, 8], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0ygn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0fbygnP', [0, 0], 'foo bar foofoo\nbaz foo qux', [0, 10], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0gUgn', [0, 0], 'FOO bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0gUgn.', [0, 0], 'FOO bar FOO\nbaz foo qux', [0, 8], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0dgngv', [0, 0], ' bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0dgngvo', [0, 0], ' bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/zzz<CR>gn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'normal'],
    ['foo bar foo\nbaz foo qux', 'gn', [0, 4], 'foo bar foo\nbaz foo qux', [0, 4], 'normal'],
    ['foo bar foo\nbaz foo qux', 'dgn', [0, 4], 'foo bar foo\nbaz foo qux', [0, 4], 'normal'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0jjgn', [0, 0], 'foo bar foo\nbaz foo qux', [1, 6], 'visual'],
    ['foo bar foo\nbaz foo qux', '/o<CR>gg0fbjgn', [0, 0], 'foo bar foo\nbaz foo qux', [1, 5], 'visual'],
    ['uno 😀 dos 😀 tres', '/😀<CR>gn', [0, 0], 'uno 😀 dos 😀 tres', [0, 4], 'visual'],
    ['uno 😀 dos 😀 tres', '/😀<CR>gno', [0, 0], 'uno 😀 dos 😀 tres', [0, 4], 'visual'],
    ['uno 😀 dos 😀 tres', '/😀<CR>gg0dgn.', [0, 0], 'uno  dos  tres', [0, 9], 'normal'],
    ['uno 😀 dos 😀 tres', '/😀<CR>gg0cgn:)<Esc>.', [0, 0], 'uno :) dos :) tres', [0, 12], 'normal'],
    ['uno 😀 dos 😀 tres', '/dos\\|tres<CR>gg0vgngn', [0, 0], 'uno 😀 dos 😀 tres', [0, 17], 'visual'],
    ['uno 😀 dos 😀 tres', '/dos\\|tres<CR>gg0vgngno', [0, 0], 'uno 😀 dos 😀 tres', [0, 0], 'visual'],
    ['ab\ncd\nab', '/ab<CR>gg0jgN', [0, 0], 'ab\ncd\nab', [0, 0], 'visual'],
    ['ab\ncd\nab', '/ab<CR>gg0jgNo', [0, 0], 'ab\ncd\nab', [0, 1], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg07gn', [0, 0], 'foo bar foo\nbaz foo qux', [0, 2], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg07gN', [0, 0], 'foo bar foo\nbaz foo qux', [0, 0], 'visual'],
    ['foo bar foo\nbaz foo qux', '/foo<CR>gg0d8gn', [0, 0], 'foo bar \nbaz foo qux', [0, 7], 'normal'],
    ['é aa abab aa xa\nñé abab é 😀 ä', '/x\\|😀<CR>gg0egn<Esc>j', [0, 0], 'é aa abab aa xa\nñé abab é 😀 ä', [1, 13], 'normal'],
    ['é aa abab aa xa\nñé abab é 😀 ä', '/x\\|😀<CR>gg0egN<Esc>j', [0, 0], 'é aa abab aa xa\nñé abab é 😀 ä', [1, 10], 'normal'],
    ['é aa abab aa xa\nñé abab é 😀 ä', '/x<CR>gg0lvgn<Esc>j', [0, 0], 'é aa abab aa xa\nñé abab é 😀 ä', [1, 13], 'normal'],
    ['é aa abab aa xa\nñé abab é 😀 ä', '/x\\|😀<CR>gg0egn<C-c>j', [0, 0], 'é aa abab aa xa\nñé abab é 😀 ä', [1, 13], 'normal'],
    ['é aa abab aa xa\nñé abab é 😀 ä', '/x\\|😀<CR>gg0egnj', [0, 0], 'é aa abab aa xa\nñé abab é 😀 ä', [1, 3], 'visual'],
    ['é aa abab aa xa\nñé abab é 😀 ä', '/x\\|😀<CR>gg0egnvj', [0, 0], 'é aa abab aa xa\nñé abab é 😀 ä', [1, 3], 'normal'],
    ['é aa abab aa xa\nñé abab é 😀 ä', '/x\\|😀<CR>gg0egnyj', [0, 0], 'é aa abab aa xa\nñé abab é 😀 ä', [1, 13], 'normal'],
    ['abc\nabcdefgh\nab', 'v$<Esc>j', [0, 0], 'abc\nabcdefgh\nab', [1, 2], 'normal'],
    ['abc\nabcdefgh\nab', 'lvll<Esc>j', [0, 0], 'abc\nabcdefgh\nab', [1, 2], 'normal'],
    ['x1 x2 x3\nx4 x5', '/x\\d<CR>gg0dvgn', [0, 0], ' x2 x3\nx4 x5', [0, 0], 'normal'],
    ['x1 x2 x3\nx4 x5', '/x\\d<CR>gg0dVgn', [0, 0], ' x2 x3\nx4 x5', [0, 0], 'normal'],
    ['x1 x2 x3\nx4 x5', '/x\\d<CR>gg0cvgnZ<Esc>', [0, 0], 'Z x2 x3\nx4 x5', [0, 0], 'normal'],
    ['x1 x2 x3\nx4 x5', '/x\\d<CR>gg0dVgN', [0, 0], ' x2 x3\nx4 x5', [0, 0], 'normal'],
    ['\nab ä a ba\naa a ä\n', '/x\\=<CR>G$dgn2.', [0, 0], 'ab ä a ba\naa a ä\n', [0, 0], 'normal'],
    ['ab\ncd\nab', '/$<CR>gg0gn', [0, 0], 'ab\ncd\nab', [0, 2], 'visual'],
    ['ab\ncd\nab', '/$<CR>gg0gnd', [0, 0], 'abcd\nab', [0, 2], 'normal'],
    ['ab\ncd\nab', '/^<CR>gg0lgn', [0, 0], 'ab\ncd\nab', [1, 0], 'visual'],
    ['ab\ncd\nab', '/^<CR>gg0lgnd', [0, 0], 'ab\nd\nab', [1, 0], 'normal'],
  ];
  it.each(cases)('%j con %s', (start, keys, at, text, cursor, mode) => {
    const v = run(start, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, mode]);
  });

  it('sin una búsqueda anterior, o sin coincidencias, lo dice y no mueve nada', () => {
    const sinBusqueda = run('foo bar', 'lgn');
    expect([sinBusqueda.mode, sinBusqueda.cursor]).toEqual(['normal', [0, 1]]);
    expect(sinBusqueda.message).toMatch(/No hay una búsqueda anterior/);
    const sinCoincidencia = run('foo bar', '/foo<CR>xxxlgn');
    expect([sinCoincidencia.mode, sinCoincidencia.cursor]).toEqual(['normal', [0, 1]]);
    expect(sinCoincidencia.message).toMatch(/Patrón no encontrado: foo/);
  });
});

describe('varios comandos en una línea de `:` y los de sangría', () => {
  // Sacados de Vim 9.1 con `loop.py vim --casos` y `set et sw=4`.
  const TEXT = '  ana b\nbeto\n    ana  \n\nzeta';
  const cases: [string, Pos, string, Pos][] = [
    [':g/./s/q/X/|s/a/A/<CR>', [0, 2], '  Ana b\nbeto\n    Ana  \n\nzetA', [4, 0]],
    [':g/./s/e/E/|t.<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [0, 0]],
    [':g/ana/d|d<CR>u', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':d|u|d<CR>', [0, 2], 'beto\n    ana  \n\nzeta', [0, 0]],
    [':d|u|d<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 4]],
    [':d|u|d|u<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    ['x:d|u|u<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    ['x:d|u|red<CR>', [2, 5], '  ana b\nbeto\n\nzeta', [2, 0]],
    ['xx:u|red|d<CR>uu', [1, 1], '  ana b\nbto\n    ana  \n\nzeta', [1, 1]],
    [':norm x<CR>:norm :d|u<CR>', [0, 2], '  na b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':norm x|:d<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    [':s/a/X/|d<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    [':2|d<CR>', [0, 2], '  ana b\n    ana  \n\nzeta', [1, 4]],
    [':d|d<CR>', [2, 5], '  ana b\nbeto\nzeta', [2, 0]],
    [':d|d<CR>u', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    [':d|zzz|d<CR>', [0, 2], 'beto\n    ana  \n\nzeta', [0, 0]],
    [':zzz|d<CR>', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    [':9d|d<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    [':s/q/x/|d<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':s/a\\|b/X/g|s/n/N/<CR>', [2, 5], '  ana b\nbeto\n    XNX  \n\nzeta', [2, 4]],
    [':s/a|b/X/|d<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    [':s/a/b|c/<CR>', [0, 2], '  b|cna b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':s/a/X/g | s/n/N/ | t.<CR>', [2, 5], '  ana b\nbeto\n    XNX  \n    XNX  \n\nzeta', [3, 4]],
    [':g/ana/s/a/X/|s/n/N/<CR>', [1, 1], '  XNa b\nbeto\n    XNa  \n\nzeta', [2, 4]],
    [':g/ana/t.|s/a/X/<CR>u', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 0]],
    [':g/ana/d|d<CR>', [2, 5], 'zeta', [0, 0]],
    [':norm x|d<CR>', [1, 1], '  ana b\nbto\n    ana  \n\nzeta', [1, 0]],
    [':norm fbi|x<CR>', [0, 2], '  ana |xb\nbeto\n    ana  \n\nzeta', [0, 7]],
    [':t.|m0<CR>', [2, 5], '    ana  \n  ana b\nbeto\n    ana  \n\nzeta', [0, 4]],
    [':t.|m0<CR>u', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    [':y|pu|pu!<CR>', [0, 2], '  ana b\n  ana b\n  ana b\nbeto\n    ana  \n\nzeta', [1, 2]],
    [':ma a|3|ka|\'ad<CR>', [2, 5], '  ana b\nbeto\n\nzeta', [2, 0]],
    [':|d<CR>', [1, 1], '  ana b\n    ana  \n\nzeta', [1, 4]],
    [':d|<CR>', [0, 2], 'beto\n    ana  \n\nzeta', [0, 0]],
    [':d||d<CR>', [2, 5], '  ana b\nbeto\nzeta', [2, 0]],
    [':%s/a/X/|noh|d<CR>', [1, 1], '  Xna b\nbeto\n    Xna  \n', [3, 0]],
    [':s/a/X/e|d<CR>', [0, 2], 'beto\n    ana  \n\nzeta', [0, 0]],
    [':s/a/X/|&&|d<CR>', [2, 5], '  ana b\nbeto\n\nzeta', [2, 0]],
    [':s/a/X/|3s<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    [':>|><CR>', [0, 2], '          ana b\nbeto\n    ana  \n\nzeta', [0, 10]],
    [':>|2<<CR>', [2, 5], '  ana b\nbeto\n        ana  \n\nzeta', [1, 0]],
    [':sor|1d<CR>', [1, 1], '    ana  \n  ana b\nbeto\nzeta', [0, 4]],
    [':3|norm ix<CR>', [0, 2], '  ana b\nbeto\n    xana  \n\nzeta', [2, 4]],
    [':1,2d|u<CR>', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':d|red<CR>', [1, 1], '  ana b\n    ana  \n\nzeta', [1, 4]],
    [':u<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    ['x:u<CR>', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    ['xx:u<CR>', [1, 1], '  ana b\nbto\n    ana  \n\nzeta', [1, 1]],
    ['xx:u|u<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    ['xx:u|d<CR>', [2, 5], '  ana b\nbeto\n\nzeta', [2, 0]],
    ['xx:u|d<CR>u', [1, 1], '  ana b\nbto\n    ana  \n\nzeta', [1, 0]],
    ['xuu:red<CR>', [0, 2], '  na b\nbeto\n    ana  \n\nzeta', [0, 2]],
    ['xxuu:red|red<CR>', [2, 5], '  ana b\nbeto\n    a  \n\nzeta', [2, 5]],
    ['xxuu:redo<CR>x', [1, 1], '  ana b\nbo\n    ana  \n\nzeta', [1, 1]],
    ['xxuu:red<CR>u', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    ['xjx:undo<CR>', [2, 5], '  ana b\nbeto\n    aa  \n\nzeta', [3, 0]],
    ['xjxuu:redo<CR>', [1, 1], '  ana b\nbto\n    ana  \n\nzeta', [1, 1]],
    ['x:d<CR>:u<CR>:u<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':1,2d|u<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    ['xx:un<CR>', [1, 1], '  ana b\nbto\n    ana  \n\nzeta', [1, 1]],
    ['xjx:2u<CR>', [0, 2], '  na b\nbeo\n    ana  \n\nzeta', [1, 2]],
    ['x:u|red<CR>', [2, 5], '  ana b\nbeto\n    aa  \n\nzeta', [2, 5]],
    ['xx:norm x<CR>:u<CR>', [1, 1], '  ana b\nbo\n    ana  \n\nzeta', [1, 1]],
    [':le<CR>', [0, 2], 'ana b\nbeto\n    ana  \n\nzeta', [0, 0]],
    [':%le<CR>', [2, 5], 'ana b\nbeto\nana  \n\nzeta', [2, 0]],
    [':%le 3<CR>', [1, 1], '   ana b\n   beto\n   ana  \n   \n   zeta', [1, 3]],
    [':%le<CR>u', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':le<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    [':%left 2|1d<CR>', [1, 1], '  beto\n  ana  \n  \n  zeta', [0, 2]],
    [':3le<CR>', [0, 2], '  ana b\nbeto\nana  \n\nzeta', [0, 2]],
    [':3le<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    [':le 0<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    [':le2<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
    [':2le<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    [':2le<CR>xu', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    [':ce 20<CR>', [0, 2], '       ana b\nbeto\n    ana  \n\nzeta', [0, 7]],
    [':%ce 20<CR>', [2, 5], '       ana b\n        beto\n        ana  \n\n        zeta', [2, 8]],
    [':%ce 21<CR>', [1, 1], '        ana b\n        beto\n         ana  \n\n        zeta', [1, 8]],
    [':%ri 20<CR>', [0, 2], '               ana b\n                beto\n                 ana  \n\n                zeta', [0, 15]],
    [':right 12<CR>', [2, 5], '  ana b\nbeto\n         ana  \n\nzeta', [2, 9]],
    [':%right 3<CR>', [1, 1], 'ana b\nbeto\nana  \n\nzeta', [1, 0]],
    [':ri<CR>', [0, 2], '                                                                           ana b\nbeto\n    ana  \n\nzeta', [0, 75]],
    [':ce<CR>', [2, 5], '  ana b\nbeto\n                                      ana  \n\nzeta', [2, 38]],
    [':%ce 20<CR>u', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    [':center 9|le<CR>', [0, 2], 'ana b\nbeto\n    ana  \n\nzeta', [0, 0]],
    [':g/ana/le<CR>', [2, 5], 'ana b\nbeto\nana  \n\nzeta', [2, 0]],
    [':g/ana/ri 10<CR>u', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [0, 0]],
    ['jlll:le<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    ['jj:le 2<CR>', [2, 5], '  ana b\nbeto\n    ana  \n\n  zeta', [4, 2]],
    [':2,3le 1<CR>', [1, 1], '  ana b\n beto\n ana  \n\nzeta', [1, 1]],
    ['G:%le 4<CR>', [0, 2], '    ana b\n    beto\n    ana  \n    \n    zeta', [4, 4]],
    [':le -1<CR>', [2, 5], '  ana b\nbeto\nana  \n\nzeta', [2, 0]],
    [':le x<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    [':%lef<CR>', [0, 2], 'ana b\nbeto\nana  \n\nzeta', [0, 0]],
    ['fb:le<CR>', [2, 5], '  ana b\nbeto\nana  \n\nzeta', [2, 0]],
    ['G$:1le 2<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [4, 0]],
    ['jj$:%ri 9<CR>', [0, 2], '    ana b\n     beto\n      ana  \n\n     zeta', [2, 6]],
    [':le 3<CR>`]', [2, 5], '  ana b\nbeto\n   ana  \n\nzeta', [2, 3]],
    [':%le 3<CR>`[', [1, 1], '   ana b\n   beto\n   ana  \n   \n   zeta', [1, 3]],
    [':%le 3<CR>`]', [0, 2], '   ana b\n   beto\n   ana  \n   \n   zeta', [0, 3]],
    [':%le 3<CR>`.', [2, 5], '   ana b\n   beto\n   ana  \n   \n   zeta', [0, 0]],
    [':ce 20<CR>.', [1, 1], '  ana b\n        beto\n    ana  \n\nzeta', [1, 8]],
    [':%le 3<CR>``', [0, 2], '   ana b\n   beto\n   ana  \n   \n   zeta', [0, 0]],
    [':2,3le 1<CR>`[', [2, 5], '  ana b\n beto\n ana  \n\nzeta', [2, 1]],
    [':2,3le 1<CR>`]', [1, 1], '  ana b\n beto\n ana  \n\nzeta', [1, 1]],
    [':2,3le 1<CR>`.', [0, 2], '  ana b\n beto\n ana  \n\nzeta', [1, 0]],
    ['xj:s/e/E/|1|d<CR>u', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    ['xj:s/e/E/|1|d<CR>uu', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    ['qaxq:d|norm @a<CR>', [0, 2], 'eto\n    ana  \n\nzeta', [0, 0]],
    ['vj:d|d<CR>', [0, 2], '\nzeta', [0, 0]],
    ['2:d|d<CR>', [2, 5], '  ana b\nbeto', [1, 0]],
    [':s/ana/x|y/g|d<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 1]],
    [':s#a#b#|d<CR>', [0, 2], 'beto\n    ana  \n\nzeta', [0, 0]],
    [':s/a/\\|/|d<CR>', [2, 5], '  ana b\nbeto\n\nzeta', [2, 0]],
    [':2,3j|d<CR>', [1, 1], '  ana b\n\nzeta', [1, 0]],
    [':k a|2|k b|\'a,\'bd<CR>', [1, 1], '  ana b\n    ana  \n\nzeta', [1, 4]],
    [':pu|d<CR>', [2, 5], '  ana b\nbeto\n    ana  \n\nzeta', [2, 5]],
    ['yy:pu|2d|pu<CR>', [1, 1], '  ana b\nbeto\nbeto\n    ana  \n\nzeta', [2, 0]],
    [':d|norm u<CR>', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    [':d|norm x<CR>u', [1, 1], '  ana b\nbeto\n    ana  \n\nzeta', [1, 0]],
    [':s/a/X/|norm xu<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 0]],
    [':g/a/d|norm u<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [4, 0]],
    [':g/a/s//X/|norm u<CR>u', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [4, 0]],
    ['x:und<CR>', [0, 2], '  ana b\nbeto\n    ana  \n\nzeta', [0, 2]],
  ];
  it.each(cases)('%s desde %j', (keys, at, text, cursor) => {
    const v = run(TEXT, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });

  // `linelen` de Vim: el tabulador se mide donde está, y en `:right` la sangría se ajusta hasta que calce.
  it.each<[string, Pos, string, Pos]>([
    [':ce 20<CR>', [0, 0], '       a\tb\nab\tcd\te', [0, 7]],
    [':ri 20<CR>', [0, 0], '              a\tb\nab\tcd\te', [0, 14]],
    [':ri 17<CR>', [1, 0], '    a\tb\nab\tcd\te', [1, 0]],
    [':ri 23<CR>', [1, 0], '    a\tb\n     ab\tcd\te', [1, 5]],
  ])('con un tabulador en medio, %s desde %j', (keys, at, text, cursor) => {
    const v = run('    a\tb\nab\tcd\te', keys, at);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });
});

describe('direcciones con patrón en `:`, y `@:`', () => {
  // Sacados de Vim 9.1 con `loop.py vim --casos` y `set et sw=4`.
  const TEXT = 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin';
  const cases: [string, Pos, string, Pos][] = [
    [':/ana/d<CR>', [0, 4], 'uno ana\n  dos\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    [':/dos/d<CR>', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [4, 0]],
    [':?ana?d<CR>', [4, 0], 'uno ana\n  dos\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    [':?dos?d<CR>', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [4, 0]],
    [':/ana/,/dos/d<CR>', [4, 0], 'tres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/dos/,/ana/d<CR>', [0, 4], 'uno ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':1;/dos/d<CR>', [4, 0], 'tres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':1,/dos/d<CR>', [5, 1], 'tres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/ana/+1d<CR>', [0, 4], 'uno ana\n  dos\ntres ana\n  cinco dos\nfin', [3, 2]],
    [':/ana/-1d<CR>', [2, 2], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':/ana/;+1d<CR>', [4, 0], 'tres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/dos/;/cinco/d<CR>', [5, 1], 'uno ana\nfin', [1, 0]],
    [':/nada/d<CR>', [0, 4], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 4]],
    [':/nada/d|d<CR>', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [2, 2]],
    [':?nada?d<CR>', [4, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [4, 0]],
    [':/ana<CR>', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/dos/<CR>', [0, 4], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 2]],
    [':?ana?<CR>', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/b\\/c/d<CR>', [4, 0], 'uno ana\n  dos\ntres ana\n  cinco dos\nfin', [3, 2]],
    [':?b/c?d<CR>', [5, 1], 'uno ana\n  dos\ntres ana\n  cinco dos\nfin', [3, 2]],
    [':/ana/m0<CR>', [0, 4], 'tres ana\nuno ana\n  dos\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/dos/t.<CR>', [2, 2], 'uno ana\n  dos\ntres ana\n  cinco dos\ncuatro b/c\n  cinco dos\nfin', [3, 2]],
    [':/ana/s/ana/X/<CR>', [4, 0], 'uno X\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/ana/s//X/<CR>', [5, 1], 'uno X\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/dos/,$s/s/S/g<CR>', [0, 4], 'uno ana\n  doS\ntreS ana\ncuatro b/c\n  cinco doS\nfin', [4, 2]],
    [':g/ana/.,/dos/s/^/> /<CR>', [2, 2], '> uno ana\n>   dos\n> tres ana\n> cuatro b/c\n>   cinco dos\nfin', [4, 0]],
    [':g/dos/?ana?d<CR>', [4, 0], '  dos\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':/ana/d|/dos/d<CR>', [5, 1], '  dos\ntres ana\ncuatro b/c\nfin', [3, 0]],
    [':1|/ana/d<CR>', [0, 4], 'uno ana\n  dos\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    [':/a\\|b/d<CR>', [2, 2], 'uno ana\n  dos\ntres ana\n  cinco dos\nfin', [3, 2]],
    [':2;+1d<CR>', [4, 0], 'uno ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':1,3;/dos/d<CR>', [5, 1], 'uno ana\n  dos\nfin', [2, 0]],
    [':1;3d<CR>', [0, 4], 'cuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':,/dos/d<CR>', [2, 2], 'uno ana\n  dos\nfin', [2, 0]],
    [':/ana/,d<CR>', [4, 0], 'fin', [0, 0]],
    [':/ana/y|$pu<CR>', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin\nuno ana', [6, 0]],
    [':/ana/norm x<CR>', [0, 4], 'uno ana\n  dos\nres ana\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    [':/dos/><CR>', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\n      cinco dos\nfin', [4, 6]],
    [':;+1d<CR>', [4, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c', [3, 0]],
    [':/uno/d<CR>', [5, 1], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':?fin?d<CR>', [0, 4], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos', [4, 2]],
    [':/^$/d<CR>', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [2, 2]],
    [':/^/d<CR>', [4, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos', [4, 2]],
    [':/ana/=<CR>', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [5, 1]],
    [':/ana//dos/d<CR>', [0, 4], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [4, 0]],
    [':t/ana/<CR>', [2, 2], 'uno ana\ntres ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':m/dos/<CR>', [4, 0], 'uno ana\n  dos\n  cinco dos\ntres ana\ncuatro b/c\nfin', [2, 2]],
    [':m?ana?<CR>', [5, 1], 'uno ana\n  dos\ntres ana\nfin\ncuatro b/c\n  cinco dos', [3, 0]],
    [':1,2m/cinco/<CR>', [0, 4], 'tres ana\ncuatro b/c\n  cinco dos\nuno ana\n  dos\nfin', [4, 2]],
    [':1t/dos/-1<CR>', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\nuno ana\n  cinco dos\nfin', [4, 0]],
    [':s/a/X/<CR>j@:', [4, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [5, 0]],
    [':d<CR>@:', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c', [3, 0]],
    [':d<CR>2@:', [0, 4], 'cuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':d<CR>@:u', [2, 2], 'uno ana\n  dos\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    [':d<CR>2@:u', [4, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [4, 0]],
    [':d<CR>@:@@', [5, 1], 'uno ana\n  dos\ntres ana', [2, 0]],
    [':d|d<CR>@:', [0, 4], '  cinco dos\nfin', [0, 2]],
    ['@:', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [2, 2]],
    [':/dos/d<CR>@:', [4, 0], 'uno ana\ntres ana\ncuatro b/c\nfin', [3, 0]],
    [':t.|s/$/!/<CR>@:', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin\nfin!\nfin!!', [7, 0]],
    [':t.<CR>x@:u', [0, 4], 'uno ana\nno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    ['qa:d<CR>q@:', [2, 2], 'uno ana\n  dos\n  cinco dos\nfin', [2, 2]],
    [':norm x<CR>j@:', [4, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\n cinco dos\nin', [5, 0]],
    [':1<CR>j@:x', [5, 1], 'no ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    ['x:u<CR>x@:', [0, 4], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 4]],
    [':/ana/d<CR>n', [2, 2], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 5]],
    [':/ana/d<CR>N', [4, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 5]],
    [':?dos?<CR>nx', [5, 1], 'uno ana\n  os\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 2]],
    [':/dos/,/ana/d<CR>u', [0, 4], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 2]],
    [':/ana/;+1d<CR>u', [2, 2], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/ana/<CR>``x', [4, 0], 'no ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/ana/<CR>\'\'x', [5, 1], 'no ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':2;+1d<CR>``x', [0, 4], 'no ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':/ana/d<CR>``x', [2, 2], '  dos\ntrs ana\ncuatro b/c\n  cinco dos\nfin', [1, 2]],
    ['j2@:', [4, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [5, 0]],
    [':d<CR>:nada<CR>@:', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos', [4, 2]],
    [':d<CR>j3@:', [0, 4], '  dos\nfin', [1, 0]],
    ['dd:/ana/<CR>.', [2, 2], '  dos\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    ['/dos<CR>:/ana/<CR>nx', [4, 0], 'uno na\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 4]],
    [':s/a/X/<CR>:/dos/<CR>&', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 2]],
    [':/dos/s/o/O/<CR>j&', [0, 4], 'uno ana\n  dOs\ntres ana\ncuatro b/c\n  cinco dos\nfin', [2, 2]],
    // `@:` guarda la línea aunque un comando suyo falle; sin línea antes, falla y corta lo que sigue.
    [':d|nada|d<CR>j@:', [0, 0], '  dos\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':d<CR>:nada|d<CR>j@:', [0, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 2]],
    [':d<CR>:/nada/d|d<CR>j@:', [0, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 2]],
    [':norm @:x<CR>', [0, 0], TEXT, [0, 0]],
    ['qaj@:xq@a', [0, 0], 'uno ana\n dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    // Una línea de `:` que corre desde una macro no reemplaza a `@:`.
    ['qa:d<CR>q:s/a/X/<CR>@aj@:', [0, 0], 'tres ana\ncuXtro b/c\n  cinco dos\nfin', [1, 0]],
    // Un rango al revés dentro de `:g` falla y corta el `:g`; un rango solo va a su segunda dirección (#207).
    [':g/dos/;/ana/d<CR>', [0, 0], 'uno ana\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    [':g/dos/;/ana/d<CR>u', [4, 2], TEXT, [1, 2]],
    [':g/cinco/.,1d<CR>', [0, 0], TEXT, [4, 0]],
    [':g/dos/.,1d<CR>', [4, 2], TEXT, [1, 0]],
    [':g/dos/.,0d<CR>', [0, 0], TEXT, [1, 0]],
    [':g/ana/.+1,.d<CR>', [0, 0], TEXT, [0, 0]],
    [':g/dos/s/^/X/|.,1d<CR>', [0, 0], 'uno ana\nX  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':g/dos/.,1<CR>', [4, 2], TEXT, [0, 0]],
    [':5,2<CR>', [0, 0], TEXT, [1, 2]],
    // Si un `:s` cambió algo, el `:g` termina en el primer no blanco, aunque después algo falle o mueva el cursor.
    [':g/dos/;/ana/s/^/X/<CR>', [0, 0], 'uno ana\nX  dos\nXtres ana\ncuatro b/c\n  cinco dos\nfin', [4, 2]],
    [':g/dos/s/^/X/|norm l<CR>', [0, 0], 'uno ana\nX  dos\ntres ana\ncuatro b/c\nX  cinco dos\nfin', [4, 0]],
    // Otro patrón después de un desplazamiento busca desde ahí; un número solo vale por `+número`, y se aceptan espacios.
    [':/ana/+/dos/d<CR>', [0, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [4, 0]],
    [':/ana/+/dos/d<CR>n', [0, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [1, 2]],
    [':/ana/-/dos/d<CR>', [4, 2], 'uno ana\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':/ana/+?uno?d<CR>', [0, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':/ana/2/dos/d<CR>', [0, 0], 'uno ana\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':/ana/1/cinco/-1d<CR>', [0, 0], 'uno ana\n  dos\ntres ana\n  cinco dos\nfin', [3, 2]],
    [':/ana/ /dos/d<CR>', [4, 2], 'uno ana\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':/ana/+ /dos/d<CR>', [0, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [4, 0]],
    [':/ana/ +1d<CR>', [0, 0], 'uno ana\n  dos\ntres ana\n  cinco dos\nfin', [3, 2]],
    [':/ana/2d<CR>', [0, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\nfin', [4, 0]],
    [':.2d<CR>', [0, 0], 'uno ana\n  dos\ncuatro b/c\n  cinco dos\nfin', [2, 0]],
    [':3 +1d<CR>', [4, 2], 'uno ana\n  dos\ntres ana\n  cinco dos\nfin', [3, 2]],
    // El desplazamiento pegado al patrón queda dentro del archivo (`do_search`); el que viene después de un espacio, no.
    // Con una dirección de antes por encima de la primera línea, el patrón se busca desde el cursor.
    [':g/uno/.,/dos/-2d<CR>', [0, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':g/ana/.,/dos/-2d<CR>', [0, 0], '  dos\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':/dos/-3d<CR>', [3, 0], 'uno ana\ntres ana\ncuatro b/c\n  cinco dos\nfin', [1, 0]],
    [':1,/dos/-3d<CR>', [0, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':/fin/+9d<CR>', [0, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos', [4, 2]],
    [':/dos/-2 -1d<CR>', [0, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':/dos/-9/ana/<CR>', [0, 0], TEXT, [2, 0]],
    // Dentro de `:g`, `:s` deja el cursor en la columna 0, y con la bandera `n` también cuenta para el primer no blanco.
    [':g/dos/s/o//n|norm $<CR>', [0, 0], TEXT, [4, 2]],
    [':g/dos/s/o/O/|norm x<CR>', [0, 0], 'uno ana\n dOs\ntres ana\ncuatro b/c\n cincO dos\nfin', [4, 1]],
    // Un rango solo que cae antes de la línea 0 falla con E16 sin mover el cursor; la línea 0 vale por la 1 y una
    // después de la última, por la última. Solo cuenta la segunda dirección (#207).
    [':-9<CR>x', [3, 1], 'uno ana\n  dos\ntres ana\ncatro b/c\n  cinco dos\nfin', [3, 1]],
    [':-5<CR>x', [3, 1], 'uno ana\n  dos\ntres ana\ncatro b/c\n  cinco dos\nfin', [3, 1]],
    [':.-5<CR>', [3, 1], TEXT, [3, 1]],
    [':-9<CR>u', [3, 1], TEXT, [3, 1]],
    [':-4<CR>', [3, 1], TEXT, [0, 0]],
    [':2,-9<CR>', [4, 2], TEXT, [4, 2]],
    [':-9,2<CR>', [4, 2], TEXT, [1, 2]],
    [':/dos/-9<CR>', [3, 0], TEXT, [0, 0]],
    // Antes y después de la coma o del punto y coma se aceptan espacios, como en `get_address`.
    [':2, 4d<CR>', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':2 , 4d<CR>', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':1;  +1d<CR>', [3, 0], 'tres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':2,  /cinco/d<CR>', [0, 0], 'uno ana\nfin', [1, 0]],
    [':2,  3<CR>', [5, 0], TEXT, [2, 0]],
    // `;` deja el cursor en su dirección, dentro del archivo, aunque después algo falle; si cayó antes de la primera
    // línea, lo que sigue se cuenta desde ahí (`check_cursor` lo devuelve a la primera al terminar).
    [':-9;+2<CR>', [3, 0], TEXT, [0, 0]],
    [':-9;+12<CR>', [3, 0], TEXT, [5, 0]],
    [':-9;<CR>', [3, 4], TEXT, [0, 4]],
    [':-9;9d<CR>', [3, 4], TEXT, [0, 4]],
    [':-9;-9<CR>', [3, 4], TEXT, [0, 4]],
    [':2;-9<CR>', [3, 4], TEXT, [1, 4]],
    [':9;-9<CR>', [3, 4], TEXT, [5, 2]],
    [':9;-2<CR>', [1, 0], TEXT, [3, 0]],
    [':9;.<CR>', [1, 4], TEXT, [5, 0]],
    [':-1;+1d<CR>', [0, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':-9;/dos/<CR>', [3, 0], TEXT, [1, 2]],
    [':-9;?ana?<CR>', [3, 4], TEXT, [2, 0]],
    [':9;?ana?<CR>', [1, 0], TEXT, [2, 0]],
    // Esa línea de antes de la primera no queda para la línea de `:` que sigue, ni al repetirla con `@:`.
    [':-9;<CR>G:.-1<CR>', [3, 4], TEXT, [4, 2]],
    [':-9;+2<CR>j@:x', [3, 4], 'uno na\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 4]],
    // Fuera de `:g`, un rango al revés pregunta si se da vuelta, como `ask_yesno` de Vim: `y` lo da vuelta, `n`, Esc y
    // Ctrl-c no hacen nada (tampoco lo que sigue al `|`), y cualquier otra tecla se come y se vuelve a preguntar (#207).
    [':4,2d<CR>y', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':4,2d<CR>n', [3, 1], TEXT, [3, 1]],
    [':4,2d<CR>xy', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':4,2d<CR>3Ny', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':4,2d<CR>xnx', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfn', [5, 1]],
    [':4,2d<CR><Esc>x', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfn', [5, 1]],
    [':4,2d<CR><C-c>x', [5, 1], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfn', [5, 1]],
    [':4,2d|1d<CR>y', [5, 0], '  cinco dos\nfin', [0, 2]],
    [':4,2d|1d<CR>nx', [5, 0], 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nin', [5, 0]],
    [':/cinco/,2d<CR>nx', [0, 0], 'no ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':3;1d<CR>n', [5, 0], TEXT, [2, 0]],
    [':3;1d<CR>y', [5, 0], 'cuatro b/c\n  cinco dos\nfin', [0, 0]],
    // La respuesta corta el deshacer: lo de antes del `|` es un paso y lo que se dio vuelta, otro.
    [':4,2d<CR>yu', [0, 2], TEXT, [1, 2]],
    [':1d|3,1d<CR>yu', [5, 0], '  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 2]],
    [':1d|3,1d<CR>nu', [5, 0], TEXT, [0, 0]],
    [':4,2s/a/X/<CR>y', [0, 0], 'uno ana\n  dos\ntres Xna\ncuXtro b/c\n  cinco dos\nfin', [3, 0]],
    [':4,2s/a/X/g<CR>yu', [0, 0], TEXT, [2, 0]],
    [':4,2m0<CR>y', [0, 0], '  dos\ntres ana\ncuatro b/c\nuno ana\n  cinco dos\nfin', [2, 0]],
    [':4,2j<CR>y', [0, 0], 'uno ana\n  dos tres ana cuatro b/c\n  cinco dos\nfin', [1, 2]],
    [':4,2sort<CR>y', [0, 0], 'uno ana\n  dos\ncuatro b/c\ntres ana\n  cinco dos\nfin', [1, 2]],
    [':4,2norm Ax<CR>y', [0, 0], 'uno ana\n  dosx\ntres anax\ncuatro b/cx\n  cinco dos\nfin', [3, 10]],
    // Pregunta antes de mirar si las líneas existen (E16), y no pregunta por un comando que no existe.
    [':9,2d<CR>yx', [0, 0], 'no ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':4,2foo<CR>x', [0, 0], 'no ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    // En una macro la tecla siguiente es la respuesta, también una `q` que habría cortado la grabación; `@:` vuelve a
    // preguntar, y un `:normal` que se queda sin teclas responde que no.
    ['qa:4,2d<CR>yqu@an', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    ['qa:4,2d<CR>qyqu@a', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    ['qa:4,2d<CR>yqu:norm @axx<CR>', [0, 0], 'uno ana\n  nco dos\nfin', [1, 2]],
    ['qa:4,2d<CR>yq:norm @ay<CR>', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':4,2d<CR>nj@:y', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':4,2d<CR>n:norm @:<CR>', [0, 0], TEXT, [0, 0]],
    [':4,2d<CR>n:norm @:xx<CR>', [0, 0], TEXT, [0, 0]],
    [':4,2d<CR>n:norm @:<CR>x', [0, 0], 'no ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin', [0, 0]],
    [':4,2d<CR>n:norm @:y<CR>', [0, 0], 'uno ana\n  cinco dos\nfin', [1, 2]],
    [':4,2d<CR>n:norm @:yx<CR>', [0, 0], 'uno ana\n  inco dos\nfin', [1, 2]],
  ];
  it.each(cases)('%s desde %j', (keys, at, text, cursor) => {
    const v = run(TEXT, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

// Con `<C-o>` en insertar, el comando de `:` no termina hasta la respuesta: mientras pregunta no se vuelve a escribir
// (Vim muestra `r?`), y después sí. Lo final sale de `loop.py vim` (#207).
it('`<C-o>` con un rango al revés vuelve a insertar después de la respuesta', () => {
  const text = 'uno ana\n  dos\ntres ana\ncuatro b/c\n  cinco dos\nfin';
  const v = run(text, 'i<C-o>:4,2d<CR>', [0, 0]);
  expect(v.mode).toBe('normal');
  v.type('yX<Esc>');
  expect([v.text, v.cursor, v.mode]).toEqual(['uno ana\n  Xcinco dos\nfin', [1, 2], 'normal']);
  const w = run(text, 'i<C-o>:4,2d<CR>nX<Esc>', [0, 0]);
  expect([w.text, w.cursor, w.mode]).toEqual(['X' + text, [0, 0], 'normal']);
});

// Frontera a propósito: en Vim 9.1 este caso no termina (`loop.py vim` lo corta a los 20 s); el motor corta la
// recursión para que el juego no se cuelgue.
it('`@:` de una línea que se llama a sí misma termina', () => {
  const v = run('hola\nb a', ':norm @:@:<CR>@:', [0, 0]);
  expect([v.text, v.mode]).toEqual(['hola\nb a', 'normal']);
});

describe('`:s///c` pregunta en cada coincidencia, comparado con Vim 9.1 (#207)', () => {
  const TEXT = 'foo bar foo\nxx foo\n  foo foo\nend';
  it.each<[string, string, Pos]>([
    [':%s/foo/ab/gc<CR>yyyyy', 'ab bar ab\nxx ab\n  ab ab\nend', [2, 0]],
    [':%s/foo/ab/gc<CR>ynynn', 'ab bar foo\nxx ab\n  foo foo\nend', [2, 6]],
    [':%s/foo/ab/gc<CR>nyyyy', 'foo bar ab\nxx ab\n  ab ab\nend', [2, 0]],
    [':%s/foo/ab/c<CR>yyn', 'ab bar foo\nxx ab\n  foo foo\nend', [2, 2]],
    [':%s/foo/ab/c<CR>nnn', TEXT, [2, 2]],
    [':%s/foo/ab/gc<CR>nq', TEXT, [0, 8]],
    [':%s/foo/ab/gc<CR>y<Esc>', 'ab bar foo\nxx foo\n  foo foo\nend', [0, 7]],
    [':%s/foo/ab/gc<CR>nyyq<C-c>', 'foo bar ab\nxx ab\n  foo foo\nend', [2, 2]],
    [':%s/foo/ab/gc<CR>yl', 'ab bar ab\nxx foo\n  foo foo\nend', [0, 0]],
    [':%s/foo/ab/gc<CR>na', 'foo bar ab\nxx ab\n  ab ab\nend', [2, 2]],
    [':%s/foo/ab/gc<CR>zN yq', 'ab bar foo\nxx foo\n  foo foo\nend', [0, 7]],
    [':%s/foo/a\\rb/gc<CR>yynny', 'a\nb bar a\nb\nxx foo\n  foo a\nb\nend', [5, 0]],
    [':%s/foo/a\\rb/gc<CR>yq', 'a\nb bar foo\nxx foo\n  foo foo\nend', [1, 6]],
    [':%s/$/!/gc<CR>nyq', 'foo bar foo\nxx foo!\n  foo foo\nend', [2, 8]],
    [':s/foo/ab/cc<CR>', 'foo bar foo\nxx ab\n  foo foo\nend', [1, 0]],
    [':%s/zz/ab/c<CR>x', 'foo bar foo\nxx oo\n  foo foo\nend', [1, 3]],
  ])('responder: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [1, 3]);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });

  it.each<[string, string, Pos]>([
    [':%s/foo/ab/c|d<CR>yyy', 'ab bar foo\nxx ab\nend', [2, 0]],
    [':%s/foo/ab/c|d<CR>q', 'xx foo\n  foo foo\nend', [0, 0]],
    [':%s/foo/ab/c|d<CR>yq', 'ab bar foo\n  foo foo\nend', [1, 2]],
    [':%s/foo/ab/gc<CR>n<Esc>j', TEXT, [1, 3]],
    [':%s/foo/ab/gc<CR>nyyq``', 'foo bar ab\nxx ab\n  foo foo\nend', [1, 3]],
    [':%s/foo/ab/gc<CR>nyyq`]', 'foo bar ab\nxx ab\n  foo foo\nend', [3, 0]],
    [':%s/foo/ab/gc<CR>yyq`.', 'ab bar ab\nxx foo\n  foo foo\nend', [0, 0]],
  ])('lo que sigue al `|`, la columna y las marcas: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [1, 3]);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });

  it.each<[string, string, Pos]>([
    [':%s/foo/ab/gc<CR>yyyqu', 'ab bar ab\nxx foo\n  foo foo\nend', [1, 0]],
    [':%s/foo/ab/gc<CR>yyyquu', TEXT, [0, 0]],
    [':%s/foo/ab/gc<CR>yqu', TEXT, [0, 7]],
    [':%s/foo/ab/gc<CR>ynyyqu', 'ab bar foo\nxx ab\n  foo foo\nend', [2, 5]],
    [':%s/foo/ab/gc<CR>yyau', 'ab bar ab\nxx foo\n  foo foo\nend', [1, 0]],
    [':%s/foo/ab/gc<CR>yyyquu<C-r>', 'ab bar ab\nxx foo\n  foo foo\nend', [0, 0]],
    [':%s/foo/ab/gc|d<CR>yyyqu', 'ab bar ab\nxx ab\n  foo foo\nend', [2, 2]],
    [':d|%s/foo/ab/gc<CR>nqu', TEXT, [1, 0]],
    [':s/foo/ab/c<CR>yj&', 'foo bar foo\nxx ab\n  ab foo\nend', [2, 2]],
    [':s/foo/ab/c<CR>y:s/x/Z/&<CR>y', 'foo bar foo\nZx ab\n  foo foo\nend', [1, 0]],
    ['qa:s/foo/ab/c<CR>yj0q@a', 'foo bar foo\nxx ab\n  ab foo\nend', [3, 0]],
    ['qa:s/foo/ab/c<CR><C-c>xq2G@a', 'foo bar foo\nxx oo\n  foo foo\nend', [1, 0]],
    ['qa:%s/foo/ab/gc<CR>nqq2G@a', TEXT, [0, 8]],
  ])('deshacer, repetir y macros: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [1, 3]);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });

  it('mientras pregunta, el cursor está en la coincidencia, se ve lo que ya cambió y dice qué tecla hace qué', () => {
    const v = run(TEXT, ':%s/foo/a&/gc<CR>');
    expect(v.message).toBe('¿Cambio «foo» por «afoo»? y: sí · n: no · a: todas · l: esta y fin · q: fin');
    v.type('y');
    expect([v.text.split('\n')[0], v.cursor]).toEqual(['afoo bar foo', [0, 9]]);
    v.type('q');
    expect(v.message).toBe('');
    expect(run(TEXT, ':%s/foo/a\rb/c<CR>').message).toContain('por «a^Jb»');
  });

  it('con la pregunta abierta un reto no se da por resuelto, y las teclas que la responden valen', () => {
    const ex = { kind: 'vim', target: 'ab bar foo\nxx foo\n  foo foo\nend', allowed: [':'] } as unknown as VimExercise;
    const v = run(TEXT, ':1s/foo/ab/gc<CR>y');
    expect(v.text).toBe(ex.target);
    expect([v.asking, vimGoalReached(v, ex), keyAllowed(v, ex, 'n')]).toEqual([true, false, true]);
    v.type('n');
    expect([v.asking, vimGoalReached(v, ex), keyAllowed(v, ex, 'n')]).toEqual([false, true, false]);
  });

  it('dentro de `:g` no pregunta: cambia todo', () => {
    expect(run(TEXT, ':g/xx/s/foo/ab/c<CR>').text).toBe('foo bar foo\nxx ab\n  foo foo\nend');
  });
});

describe('buscar algo sin letras (`$`, `^`, `x*`), comparado con Vim 9.1 (#207)', () => {
  const TEXT = 'uno dos\ntres\n\ncuatro';
  it.each<[string, string, Pos]>([
    ['d/$<CR>', 's\ntres\n\ncuatro', [0, 0]],
    ['c/$<CR>X<Esc>', 'Xs\ntres\n\ncuatro', [0, 0]],
    ['y/$<CR>P', 'uno douno dos\ntres\n\ncuatro', [0, 5]],
    ['gU/$<CR>', 'UNO DOs\ntres\n\ncuatro', [0, 0]],
    ['d2/$<CR>', 's\n\ncuatro', [0, 0]],
    ['d/s$<CR>', 's\ntres\n\ncuatro', [0, 0]],
    ['d/$/e<CR>', '\ntres\n\ncuatro', [0, 0]],
    ['d/$/e-1<CR>', '\ntres\n\ncuatro', [0, 0]],
    ['d/$/s-1<CR>', 's\ntres\n\ncuatro', [0, 0]],
    ['/$<CR>dn', 'uno dos\n\ncuatro', [0, 6]],
    ['/$<CR>dn.', 'uno do\n\ncuatro', [0, 5]],
    ['v/$<CR>d', 'tres\n\ncuatro', [0, 0]],
    ['v/$/e-1<CR>d', '\ntres\n\ncuatro', [0, 0]],
    ['A<C-o>/$<CR>Z<Esc>', 'uno dos\ntresZ\n\ncuatro', [1, 4]],
  ])('un operador deja la última letra: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 0]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    ['/x*/e<CR>x', 'un dos\ntres\n\ncuatro', [0, 2]],
    ['d/x*/e<CR>', ' dos\ntres\n\ncuatro', [0, 0]],
    ['/x*/e-1<CR>dn', 'unos\ntres\n\ncuatro', [0, 2]],
    ['/^/e<CR>x', 'uno dos\nres\n\ncuatro', [1, 0]],
    ['d/^/e<CR>', 'res\n\ncuatro', [0, 0]],
    ['/^/e-1<CR>x', 'uno do\ntres\n\ncuatro', [0, 5]],
    ['/^$/e<CR>x', TEXT, [2, 0]],
    ['/^$/e+1<CR>x', 'uno dos\ntres\n\nuatro', [3, 0]],
    ['d?^?e<CR>', 'uatro', [0, 0]],
    ['2/x*/e<CR>x', 'unodos\ntres\n\ncuatro', [0, 3]],
  ])('lo que no tiene letras termina donde empieza: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 0]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    ['d/^/e;/$<CR>', '\ncuatro', [0, 0]],
    ['d/$/e;/$<CR>', '\ncuatro', [0, 0]],
    ['/$/+1<CR>nx', TEXT, [2, 0]],
    ['/$/+1<CR>nnx', 'uno dos\ntres\n\nuatro', [3, 0]],
    ['2G/a*$/+1<CR>nx', 'uno dos\ntres\n\nuatro', [3, 0]],
    ['d/o/;/^/e;/$<CR>', '\ncuatro', [0, 0]],
  ])('el `e` de una búsqueda encadenada, y `n` con un desplazamiento de líneas: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 0]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    ['d/tro/e+1;?.<CR>', '', [0, 0]],
    ['/tro/e+1;?.<CR>x', 'uno dos\ntres\n\ncuatr', [3, 4]],
    ['A<C-o>/tro/e+1<CR>Z<Esc>', 'uno dos\ntres\n\ncuatroZ', [3, 6]],
  ])('un desplazamiento que pasa el final del texto queda después de la última letra: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 0]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    ['d?$<CR>', 'uno dos\ntres\natro', [2, 0]],
    ['v?x*?e<CR>d', 'uno dos\ntres\n\ncutro', [3, 2]],
    ['2?$<CR>x', 'uno dos\ntre\n\ncuatro', [1, 2]],
    ['?^?;?$?e<CR>x', TEXT, [2, 0]],
    ['?.*?+1<CR>nx', 'uno dos\ntres\n\nuatro', [3, 0]],
  ])('hacia atrás: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [3, 2]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });
});

describe('un patrón que pasa de línea (`\\n`, `\\_s`), comparado con Vim 9.1 (#207)', () => {
  const TEXT = 'foo\nbar foo\nbar,\n  uno';
  it.each<[string, string, Pos]>([
    ['/foo\\nbar<CR>x', 'foo\nbar oo\nbar,\n  uno', [1, 4]],
    ['/\\n<CR>x', 'fo\nbar foo\nbar,\n  uno', [0, 1]],
    ['/o\\zs\\n<CR>nx', 'foo\nbar fo\nbar,\n  uno', [1, 5]],
    ['/foo\\nbar/e<CR>x', 'foo\nba foo\nbar,\n  uno', [1, 2]],
    ['d/foo\\nbar/e<CR>', 'f foo\nbar,\n  uno', [0, 1]],
    ['/,\\_s*u<CR>x', 'foo\nbar foo\nbar\n  uno', [2, 2]],
    ['/bar\\_.\\{-}uno/e<CR>x', 'foo\nbar foo\nbar,\n  un', [3, 3]],
    ['/r,\\n  uno<CR>cgnX<Esc>', 'foo\nbar foo\nbaX', [2, 2]],
    ['G?o\\nb<CR>x', 'foo\nbar fo\nbar,\n  uno', [1, 5]],
    ['/[^o]\\n<CR>x', 'foo\nbar foo\nbar\n  uno', [2, 2]],
    ['G?\\nbar?e<CR>x', 'foo\nbar foo\nba,\n  uno', [2, 2]],
    ['/^bar\\n<CR>x', 'fo\nbar foo\nbar,\n  uno', [0, 1]],
    ['/bar$\\n<CR>x', 'fo\nbar foo\nbar,\n  uno', [0, 1]],
    ['/\\n\\zsbar<CR>nx', 'foo\nbar foo\nar,\n  uno', [2, 0]],
    ['/\\n^bar,<CR>x', 'foo\nbar fo\nbar,\n  uno', [1, 5]],
    ['/o\\n^\\n<CR>x', 'fo\nbar foo\nbar,\n  uno', [0, 1]],
  ])('buscar: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    [':%s/\\n/, /<CR>', 'foo, bar foo, bar,,   uno, ', [0, 0]],
    [':%s/,\\n */;/<CR>', 'foo\nbar foo\nbar;uno', [2, 0]],
    [':s/\\n/ /<CR>', 'foo bar foo\nbar,\n  uno', [0, 0]],
    [':1,2s/\\n/-/g<CR>', 'foo-bar foo-bar,\n  uno', [0, 0]],
    [':%s/foo\\nbar/X/<CR>', 'X X,\n  uno', [0, 0]],
    [':%s/\\(o\\)\\n\\(b\\)/\\2\\r\\1/<CR>', 'fob\noar fob\noar,\n  uno', [2, 0]],
    [':%s/o\\n/[&]/<CR>', 'fo[o\n]bar fo[o\n]bar,\n  un[o\n]', [4, 0]],
    [':%s/\\n\\zs./[&]/<CR>', 'foo\n[b]ar foo\n[b]ar,\n[ ] uno', [3, 0]],
    [':%s/x*\\n/;/g<CR>', 'foo;bar foo;bar,;  uno;', [0, 0]],
    [':%s/\\n/-/|s/bar/Z/<CR>', 'foo-Z foo-bar,-  uno-', [0, 0]],
    [':%s/\\n/-/<CR>u', TEXT, [0, 0]],
    [':s/\\n/-/<CR>j&', 'foo-bar foo\nbar,-  uno', [1, 0]],
    [':%s/\\_s\\+/ /g<CR>', 'foo bar foo bar, uno ', [0, 0]],
    [':%s/o\\n/x/n<CR>`]x', 'foo\nbar foo\nbar,\n uno', [3, 0]],
  ])('reemplazar: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    [':%s/\\n//<CR>', 'foobar foobar,  uno', [0, 14]],
    [':s/\\n//<CR>x', 'fooar foo\nbar,\n  uno', [0, 3]],
    [':%s/\\n//<CR>u', TEXT, [0, 1]],
    [':s/\\n//<CR>&', 'foobar foobar,\n  uno', [0, 0]],
    [':$s/\\n//<CR>x', 'foo\nbar foo\nbar,\n uno', [3, 1]],
    [':g/foo\\nbar/d<CR>', 'bar,\n  uno', [0, 0]],
    [':v/foo\\nbar/d<CR>', 'foo\nbar foo', [1, 0]],
    [':g/foo/s/\\n/;/<CR>', 'foo;bar foo\nbar,\n  uno', [0, 0]],
  ])('unir y marcar: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos, string, Pos]>([
    ['- a\n- b\n- c', ':%s/^- \\(.*\\)\\n/\\1, /<CR>', [0, 0], 'a, - b\nc, ', [1, 0]],
    ['a\nab\nabc\nd', ':%s/^a.*\\n/X/<CR>', [0, 0], 'Xab\nXd', [1, 0]],
    ['a\n\n\nb', ':%s/^\\n/X/<CR>', [0, 0], 'a\nX\nb', [1, 0]],
    ['foo\nbar\nbaz', ':%s/\\n\\|^b/-/g<CR>', [0, 0], 'foo-bar-baz-', [0, 0]],
    ['a\nb\nc', ':%s/a*\\n*/X/<CR>', [0, 0], 'Xb\nXc', [1, 0]],
    ['ab\n\ncd e', ':%s/\\_w*/X/<CR>', [0, 0], 'X e', [0, 0]],
    ['foo\nbar foo\nbar,\n  uno', ':%s/[\\n]/,/<CR>', [0, 0], 'foo,bar foo,bar,,  uno,', [0, 0]],
    ['foo\nbar foo\nbar,\n  uno', ':%s/[^\\n]\\+/X/<CR>', [0, 0], 'X\nX\nX\nX', [3, 0]],
    ['a b', '?\\_s*<CR>dgN', [0, 0], 'a ', [0, 1]],
    [' a\n', '/\\_w*<CR>dgN', [0, 0], ' ', [0, 0]],
    ['foo\n    bar\nbaz\nzz', '/\\n\\s*\\zs\\S<CR>x', [1, 0], 'foo\n    bar\naz\nzz', [2, 0]],
    ['foo\n    bar\n    baz\n    zz', 'j0d/\\n\\s*\\zs\\S<CR>', [0, 0], 'foo\nbaz\n    zz', [1, 0]],
  ])('en los bordes: %j con %s', (text, keys, from, after, cursor) => {
    const v = run(text, keys, from);
    expect([v.text, v.cursor]).toEqual([after, cursor]);
  });

  it('`c` no pregunta por un patrón así, y no cambia nada', () => {
    const v = run(TEXT, ':%s/\\n/-/c<CR>');
    expect([v.text, v.message]).toEqual([TEXT, 'Aquí `:s` con `c` no pregunta por un patrón que pasa de línea']);
  });

  it('no se demora con un buffer largo', () => {
    const many = Array.from({ length: 5000 }, (_, i) => `foo ${i}`).join('\n');
    const start = performance.now();
    expect(run(many, ':%s/\\n/,/<CR>').text.split(',')).toHaveLength(5001);
    expect(run(many, '/9\\nfoo<CR>n').cursor).toEqual([19, 5]);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe('las teclas de insertar `<C-t> <C-d> <C-y> <C-e> <C-a>`, comparadas con Vim 9.1 (#207)', () => {
  const TEXT = 'uno dos\n  tres cuatro\n\n      cinco';
  it.each<[string, string, Pos]>([
    ['i<C-t><Esc>', '    uno dos\n  tres cuatro\n\n      cinco', [0, 4]],
    ['A<C-t>x<Esc>', '    uno dosx\n  tres cuatro\n\n      cinco', [0, 11]],
    ['ji<C-t><Esc>x', 'uno dos\n   tres cuatro\n\n      cinco', [1, 2]],
    ['jA<C-t><C-t><C-d>!<Esc>', 'uno dos\n    tres cuatro!\n\n      cinco', [1, 15]],
    ['GA<C-d><Esc>', 'uno dos\n  tres cuatro\n\n    cinco', [3, 8]],
    ['GA<C-d><C-d><C-d><Esc>', 'uno dos\n  tres cuatro\n\ncinco', [3, 4]],
    ['jo<C-t>x<CR>y<Esc>', 'uno dos\n  tres cuatro\n    x\n    y\n\n      cinco', [3, 4]],
    ['o<C-t><Esc>', 'uno dos\n\n  tres cuatro\n\n      cinco', [1, 0]],
    ['A<CR><C-t><CR>x<Esc>', 'uno dos\n\n    x\n  tres cuatro\n\n      cinco', [2, 4]],
    ['GA<CR>0<C-d>x<CR>y<Esc>', 'uno dos\n  tres cuatro\n\n      cinco\nx\ny', [5, 0]],
    ['GA<CR>^<C-d>x<CR>y<Esc>', 'uno dos\n  tres cuatro\n\n      cinco\nx\n      y', [5, 6]],
    ['GI<C-d><Esc>j', 'uno dos\n  tres cuatro\n\n    cinco', [3, 3]],
    ['A<C-t><Esc>j.', '    uno dos\n    tres cuatro\n\n      cinco', [1, 14]],
    ['A<C-t><Esc>u', TEXT, [0, 6]],
    ['2A<C-t>x<Esc>', '        uno dosxx\n  tres cuatro\n\n      cinco', [0, 16]],
    ['GR<C-d>ab<BS><BS><Esc>', 'uno dos\n  tres cuatro\n\n    cinco', [3, 3]],
    ['jRab<C-t><BS><BS><Esc>', 'uno dos\n     tres cuatro\n\n      cinco', [1, 3]],
  ])('sangría: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    ['jA<C-y><Esc>', TEXT, [1, 12]],
    ['j0i<C-y><C-y><C-y><Esc>', 'uno dos\nuno  tres cuatro\n\n      cinco', [1, 2]],
    ['i<C-e><C-e><C-e><C-e><Esc>', 'u treno dos\n  tres cuatro\n\n      cinco', [0, 4]],
    ['A<C-e><C-e><Esc>j.', 'uno doscu\n  tres cuatrocu\n\n      cinco', [1, 14]],
    ['i<C-y>x<Esc>', 'uxno dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['GA<C-e>x<Esc>', 'uno dos\n  tres cuatro\n\n      cincox', [3, 11]],
    ['jo<C-y><C-y><C-y><Esc>', 'uno dos\n  tres cuatro\n  tre\n\n      cinco', [2, 4]],
    ['2i<C-e><Esc>', 'u  no dos\n  tres cuatro\n\n      cinco', [0, 2]],
    ['R<C-e><C-e><C-e><BS><Esc>', 'u t dos\n  tres cuatro\n\n      cinco', [0, 2]],
  ])('la línea de al lado: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    ['Ahola<Esc>jA<C-a><Esc>', 'uno doshola\n  tres cuatrohola\n\n      cinco', [1, 16]],
    ['oab<CR>c<Esc>GA<C-a><Esc>', 'uno dos\nab\nc\n  tres cuatro\n\n      cincoab\n      c', [6, 6]],
    ['i<C-a>x<Esc>', 'uxno dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['ia<Esc>A<C-a><C-a><Esc>j.', 'uano dosaa\n  tres cuatroaa\n\n      cinco', [1, 14]],
    ['A<C-t>x<Esc>jA<C-a><Esc>', '    uno dosx\n    tres cuatrox\n\n      cinco', [1, 15]],
    ['iab<Left><C-a><Esc>', 'uaabbno dos\n  tres cuatro\n\n      cinco', [0, 3]],
    ['cwhola<Esc>jcw<C-a>!<Esc>', 'uhola dos\n  trhola! cuatro\n\n      cinco', [1, 8]],
    ['ihola<Esc>jR<C-a><Esc>', 'uholano dos\n  trholauatro\n\n      cinco', [1, 7]],
  ])('lo último escrito: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos, string, Pos]>([
    ['    a\n    b\n    c\n    d', 'I^<C-d><Esc>A<CR>w<Esc>', [1, 4], '    a\nb\nw\n    c\n    d', [2, 0]],
    ['    a\n    b\n    c\n    d', 'I^<C-d><Esc>jA<CR>w<Esc>', [1, 4], '    a\nb\n    c\n    w\n    d', [3, 4]],
    ['    a\n    b\n    c\n    d', 'A^<C-d><Esc>uGA<CR>w<Esc>', [1, 4], '    a\n    b\n    c\n    d\n    w', [4, 4]],
    ['    a\n    b\n    c\n    d', 'A^<C-d><Esc>jox<CR>y<Esc>', [1, 4], '    a\nb\n    c\n    x\n    y\n    d', [4, 4]],
    ['    a\n    b\n    c\n    d', 'A^<C-d><C-o>l<CR>w<Esc>', [1, 4], '    a\nb\nw\n    c\n    d', [2, 0]],
    ['    a\n    b\n    c\n    d', 'A^<C-d><Down><CR>w<Esc>', [1, 4], '    a\nb\n \n wc\n    d', [3, 1]],
    ['    a\n    b\n    c\n    d', 'A^<C-d><C-t><CR>w<Esc>', [1, 4], '    a\n    b\n    w\n    c\n    d', [2, 4]],
    ['    a\n    b\n    c\n    d', '<C-v>j$A<C-t>x<Esc>', [1, 4], '    a\n        bx\n    cx\n    d', [1, 4]],
    ['    a\n    b\n    c\n    d', '<C-v>jI<C-t>x<Esc>', [1, 4], '    a\n        xb\n        xc\n    d', [1, 0]],
    ['    a\n    b\n    c\n    d', '<C-v>jc<C-t>x<Esc>', [1, 4], '    a\n        x\n        x\n    d', [1, 8]],
    ['uno dos\n  tres cuatro\n\n      cinco', '<C-v>jI<C-t>x<Esc>', [0, 2], '    unxo dos\n  xtres cuatro\n\n      cinco', [0, 2]],
    ['uno dos\n  tres cuatro\n\n      cinco', '<C-v>jA<C-t><Esc>', [0, 2], '    uno dos\n  tres cuatro\n\n      cinco', [0, 6]],
    ['uno dos\n  tres cuatro\n\n      cinco', '<C-v>jA<C-t>x<Esc>', [0, 2], '    unox dos\n  txres cuatro\n\n      cinco', [0, 2]],
    ['uno dos\n  tres cuatro\n\n      cinco', '<C-v>jc<C-t>x<Esc>', [0, 2], '    unx dos\n  xres cuatro\n\n      cinco', [0, 6]],
    ['uno dos\n  tres cuatro\n\n      cinco', '<C-v>jI<C-d>x<Esc>', [0, 2], 'unxo dos\n  xtres cuatro\n\n      cinco', [0, 2]],
    ['uno dos\n  tres cuatro\n\n      cinco', '<C-v>jc<C-t><Esc>', [0, 2], '    un dos\n  res cuatro\n\n      cinco', [0, 5]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'jcc<C-w><C-t><Esc>', [0, 2], 'uno dos\n    \n\n      cinco', [1, 3]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'jo<C-u><C-t><Esc>', [0, 2], 'uno dos\n  tres cuatro\n    \n\n      cinco', [2, 3]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'jcc<C-u><C-t><Esc>', [0, 2], 'uno dos\n    \n\n      cinco', [1, 3]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'jo<C-u><C-t><CR>x<Esc>', [0, 2], 'uno dos\n  tres cuatro\n    \n    x\n\n      cinco', [3, 4]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'o<C-t><C-u><C-t><Esc>', [0, 2], 'uno dos\n    \n  tres cuatro\n\n      cinco', [1, 3]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'iab<Left>c<C-a><Esc>', [0, 2], 'unacabbo dos\n  tres cuatro\n\n      cinco', [0, 5]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'jA<C-t>ab<C-u><Esc>', [0, 2], 'uno dos\n    tres cuatro\n\n      cinco', [1, 14]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'i<C-t>ab<C-w><C-w><Esc>', [0, 2], '    o dos\n  tres cuatro\n\n      cinco', [0, 3]],
    ['uno dos\n  tres cuatro\n\n      cinco', 'jjj<C-v>jI<C-t>x<Esc>', [0, 2], 'uno dos\n  tres cuatro\n\n    x    cinco', [3, 0]],
    ['    b', 'Aab<Esc>i<C-o>l<C-a><Esc>', [0, 4], '    bab', [0, 5]],
    ['    b', 'Aab<Esc>i<C-o>x<C-a><Esc>', [0, 4], '    ba', [0, 5]],
    ['    b', 'Aab<Esc>iz<C-o>l<Esc>A<C-a><Esc>', [0, 4], '    bazbz', [0, 8]],
    ['    b', 'Aab<Esc>iz<C-o>ly<C-a><Esc>', [0, 4], '    bazyzb', [0, 8]],
    ['    b', 'Aab<Esc>i<C-o>ly<C-a><Esc>', [0, 4], '    bayb', [0, 6]],
    ['    b', 'Aab<Esc>rxA<C-a><Esc>', [0, 4], '    baxx', [0, 7]],
    ['    b', 'Aab<Esc>2rxA<C-a><Esc>', [0, 4], '    babab', [0, 8]],
    ['a😀b c\n  😀😀 z\n     q', '<C-v>jc<C-t>x<Esc>', [1, 4], 'a😀b c\n    😀x z\n    x', [1, 6]],
    ['ab\ncd', 'j<C-v>c<C-u><C-u><Esc>', [0, 1], 'ab', [0, 1]],
  ])('no pasa a otra inserción ni a las líneas de un bloque: %j con %s', (text, keys, from, after, cursor) => {
    const v = run(text, keys, from);
    expect([v.text, v.cursor]).toEqual([after, cursor]);
  });

  it('`<C-a><C-a>` en una macro no crece sin tope', () => {
    const v = run('a', 'ix<Esc>qaA<C-a><C-a><Esc>q40@a');
    expect(v.text.length).toBeLessThan(100_000);
    expect(v.message).toBe('Lo último que escribiste es demasiado largo para repetirlo aquí');
  });

  it('`<C-a>` sin nada escrito antes lo dice', () => {
    expect(run(TEXT, 'i<C-a>').message).toBe('Todavía no hay nada escrito antes para repetir');
  });
});

describe('`U`, las marcas con mayúscula y los registros `":` y `"/`, comparados con Vim 9.1 (#207)', () => {
  const TEXT = 'uno dos\n  tres cuatro\n\n      cinco';
  it.each<[string, string, Pos]>([
    ['xxU', TEXT, [0, 1]],
    ['xxUU', 'u dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['xxUu', 'u dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['xxUuu', 'uo dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['cwhola<Esc>xU', TEXT, [0, 1]],
    ['ix<Esc>jU', TEXT, [0, 1]],
    ['jxkyyPU', 'uno dos\n  tres cuatro\n tres cuatro\n\n      cinco', [1, 1]],
    ['xjddU', 'uo dos\n\n      cinco', [1, 0]],
    ['x:m$<CR>U', '  tres cuatro\n\n      cinco\nuo dos', [3, 0]],
    ['xddU', '  tres cuatro\n\n      cinco', [0, 2]],
    ['ia<CR>b<Esc>U', 'ua\nbno dos\n  tres cuatro\n\n      cinco', [1, 0]],
    ['ob<Esc>U', 'uno dos\n\n  tres cuatro\n\n      cinco', [1, 0]],
    ['ix<Down>y<Esc>U', 'uxno dos\n  tres cuatro\n\n      cinco', [1, 2]],
    [':s/o/0/<CR>U', 'un0 dos\n  tres cuatro\n\n      cinco', [0, 0]],
    ['x:s/o/0/<CR>U', TEXT, [0, 1]],
    ['jguukxjguuU', 'uo dos\n  tres cuatro\n\n      cinco', [1, 1]],
    ['x<C-a>U', TEXT, [0, 1]],
    ['jJU', 'uno dos\n  tres cuatro\n      cinco', [1, 12]],
    ['U', TEXT, [0, 1]],
    ['qaxxUq@a', 'u dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['XuX', TEXT, [0, 0]],
    ['XU', TEXT, [0, 0]],
  ])('`U`: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    ['mAj`Ax', 'uo dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['jmBgg\'Bx', 'uno dos\n  res cuatro\n\n      cinco', [1, 2]],
    ['mAjd`A', 'u tres cuatro\n\n      cinco', [0, 1]],
    ['jmAggdd`Ax', ' tres cuatro\n\n      cinco', [0, 1]],
    ['mamAG`Ax', 'uo dos\n  tres cuatro\n\n      cinco', [0, 1]],
    ['`Zx', 'uo dos\n  tres cuatro\n\n      cinco', [0, 1]],
  ])('marcas con mayúscula: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, Pos]>([
    [':s/uno/x/<CR>j":p', 'x dos\n s/uno/x/ tres cuatro\n\n      cinco', [1, 8]],
    ['/tres<CR>gg"/P', 'tresuno dos\n  tres cuatro\n\n      cinco', [0, 3]],
    ['/dos<CR>"/yyp', TEXT, [0, 4]],
    ['/dos<CR>"/x', TEXT, [0, 4]],
    [':2<CR>":p', 'uno dos\n  t2res cuatro\n\n      cinco', [1, 3]],
    [':s/uno/x/<CR>jV":p', 'x dos\ns/uno/x/\n\n      cinco', [1, 0]],
    ['/dos<CR>:pu /<CR>', 'uno dos\ndos\n  tres cuatro\n\n      cinco', [1, 0]],
    ['":p', TEXT, [0, 1]],
    ['/dos<CR>cw<C-r>/!<Esc>', 'uno dos!\n  tres cuatro\n\n      cinco', [0, 7]],
  ])('registros que solo se leen: %s', (keys, text, cursor) => {
    const v = run(TEXT, keys, [0, 1]);
    expect([v.text, v.cursor]).toEqual([text, cursor]);
  });

  it.each<[string, string, string, Pos]>([
    ['uno dos\n  tres cuatro\nabc\nfin a', 'x:t.<CR>U', 'no dos\nno dos\n  tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'x:t0<CR>U', 'no dos\nno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'x:t$<CR>U', 'no dos\n  tres cuatro\nabc\nfin a\nno dos', [4, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'x:t.<CR>Uu', 'no dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xr<CR>U', '\no dos\n  tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'wxr<CR>U', 'uno \ns\n  tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'wxr<CR>uU', 'uno os\n  tres cuatro\nabc\nfin a', [0, 4]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xOq<Esc>U', '\nno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xOa<Esc>uU', '\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'jxkoa<Esc>uU', 'uno dos\n\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '2oq<Esc>U', 'uno dos\nq\nq\n  tres cuatro\nabc\nfin a', [2, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '3oq<Esc>U', 'uno dos\nq\nq\nq\n  tres cuatro\nabc\nfin a', [3, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xcjq<Esc>U', '\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xVjcq<Esc>U', '\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xcipq<Esc>U', '', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xyyjvpU', 'no dos\n  tres cuatro\nno dos\n tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'jww<C-v>jxU', 'uno dos\n  tuatro\nabc\nfin a', [1, 3]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '<C-v>j~U', 'Uno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '<C-v>jrzU', 'zno dos\nz tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'j$<C-v>jdU', 'uno dos\n  t\nabc\nfin a', [1, 2]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'vjUU', 'UNO DOS\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'w<C-v>jIz<Esc>U', 'uno zdos\n  tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'x<C-v>jIz<Esc>U', 'zno dos\n  tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '<C-v>jAzz<Esc>U', 'uzzno dos\n  tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'w<C-v>jjIz<Esc>U', 'uno dos\n  tzres cuatro\nabcz\nfin a', [0, 3]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'v":d', 'uno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'v":x', 'uno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '<C-v>j":d', 'uno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '/abc<CR>V"/d', 'uno dos\n  tres cuatro\nabc\nfin a', [2, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', ':2<CR>":>>', 'uno dos\n      tres cuatro\nabc\nfin a', [1, 6]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '":g~~', 'UNO DOS\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '":gUU', 'UNO DOS\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'jmAdjgg`Aiq<Esc>', 'uno dos\nqfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'jmA:2,3d<CR>gg`Aiq<Esc>', 'uno dos\nqfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'jmAddu`Aiq<Esc>', 'uno dos\n  tres cuatro\nqabc\nfin a', [2, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'GmAdd`Aiq<Esc>', 'uno dos\n  tres cuatro\nqabc', [2, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xjjUu', 'no dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'jxGUu', 'uno dos\n tres cuatro\nabc\nfin a', [1, 1]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'wxU`[iq<Esc>', 'uno qdos\n  tres cuatro\nabc\nfin a', [0, 4]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'wxU`]iq<Esc>', 'uno qdos\n  tres cuatro\nabc\nfin a', [0, 4]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'mAxu`Ax', 'no dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'vlcz<Esc>U', 'uno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', '<C-v>jcz<Esc>U', 'no dos\nz tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'xpU', 'uno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'vyjvpU', 'uno dos\n  tres cuatro\nabc\nfin a', [1, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'VUU', 'uno dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['uno dos\n  tres cuatro\nabc\nfin a', 'v":yx', 'no dos\n  tres cuatro\nabc\nfin a', [0, 0]],
    ['x\n\ny', '>jU', '    x\n\ny', [0, 4]],
    ['x\n\ny', 'vj>U', '    x\n\ny', [0, 4]],
  ])('cuando el cambio abre, une o borra líneas: %j con %s', (text, keys, after, cursor) => {
    const v = run(text, keys, [0, 0]);
    expect([v.text, v.cursor]).toEqual([after, cursor]);
  });

  it('lo que no se puede hacer se dice', () => {
    expect(run(TEXT, 'U').message).toBe('No hay una línea que devolver a como estaba');
    expect(run(TEXT, '":yy').message).toBe('El registro : solo se lee: ponlo con p');
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1) con cada caso, salvo los mensajes, que son del editor.
describe('El registro `.` y `:delmarks` (#207)', () => {
  it.each<[string, string, string, Pos]>([
    ['abc', 'ixy<Esc>".p', 'xyxyabc', [0,3]],
    ['abc', 'ixy<Esc>".P', 'xxyyabc', [0,2]],
    ['abc', 'ixy<Esc>o<C-r>.<Esc>', 'xyabc\nxy', [1,1]],
    ['abc', 'ix<BS>y<Esc>".p', 'yyabc', [0,1]],
    ['abc', 'ixy<Left>z<Esc>".p', 'xzzyabc', [0,2]],
    ['abc', 'ia<CR>b<Esc>".p', 'a\nba\nbabc', [2,0]],
    ['abc', 'ia b<C-w>c<Esc>".p', 'a ca cabc', [0,5]],
    ['abc', '3ia<Esc>".p', 'aaaaabc', [0,3]],
    ['abc', 'oxy<Esc>".p', 'abc\nxyxy', [1,3]],
    ['abc def', 'cwzz<Esc>w".p', 'zz dzzef', [0,5]],
    ['abc', '".p', 'abc', [0,0]],
    ['abc', 'ixy<Esc>".yy', 'xyabc', [0,1]],
    ['abc', 'ixy<Esc>".x', 'xyabc', [0,1]],
    ['abc', 'ixy<Esc>2".p', 'xyxyxyabc', [0,5]],
    ['abc', 'ixy<Esc>:<C-r>.<Esc>', 'xyabc', [0,1]],
    ['abc', 'ixy<Esc>a<C-r>.<C-r>.<Esc>', 'xyxyxyabc', [0,5]],
    ['abc', 'ia<C-o>x<Esc>".p', 'aabc', [0,1]],
    ['abc', 'ixy<C-r>a<Esc>".p', 'xyxyabc', [0,3]],
    ['abc', 'yliq<C-r>"<Esc>".p', 'qaqaabc', [0,3]],
    ['abc', 'ixy<Esc>".pu', 'xyabc', [0,2]],
    ['abc', 'ixy<Esc>".p.', 'xyxyxyabc', [0,5]],
    ['abc\ndef', 'majmb:delm a<CR>`a', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmb:delm a<CR>`b', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmb:delmarks ab<CR>`b', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmb:delm a-z<CR>`b', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmb:delm!<CR>`b', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmA:delm!<CR>`A', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmA:delm A<CR>`A', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmb:delm<CR>`a', 'abc\ndef', [0,0]],
    ['abc\ndef', 'majmb:delm a b<CR>`b', 'abc\ndef', [1,0]],
    ['abc\ndef', 'majmb:delm 1<CR>`a', 'abc\ndef', [0,0]],
    ['abc\ndef', 'majmb:delm a<CR>\'a', 'abc\ndef', [1,0]],
    ['abc', 'ixy<Esc>".gp', 'xyxyabc', [0,4]],
    ['abc', 'ixy<Esc>".gP', 'xxyyabc', [0,3]],
    ['abc', 'ixy<Esc>$".gp', 'xyabcxy', [0,6]],
    ['', 'ixy<Esc>dd".gp', 'xy', [0,1]],
    ['', 'ixy<Esc>dd".p', 'xy', [0,1]],
    ['', 'ixy<Esc>dd".P', 'xy', [0,1]],
    ['abc', 'Rxy<Esc>".p', 'xyxyc', [0,3]],
    ['abc def', 'sq<Esc>".p', 'qqbc def', [0,1]],
    ['abc def', 'Aq<Esc>0".p', 'aqbc defq', [0,1]],
    ['abc def', 'ccq<Esc>".p', 'qq', [0,1]],
    ['abc\ndef', '<C-v>jIq<Esc>".p', 'qqabc\nqdef', [0,1]],
    ['abc', 'ixy<Esc>".pu<C-r>', 'xyxyabc', [0,2]],
    ['abc', 'ixy<Esc>".puu', 'abc', [0,0]],
    ['abc', 'ixy<Esc>2".p.', 'xyxyxyxyxyabc', [0,9]],
    ['abc', 'ixy<Esc>".p3.', 'xyxyxyxyxyabc', [0,9]],
    ['abc', 'ixy<Esc>".pu.', 'xyaxybc', [0,4]],
    ['abc', 'ixy<Esc>".p".p', 'xyxyxyabc', [0,5]],
    ['abc', 'ixy<Esc>a<C-r>.<Esc>', 'xyxyabc', [0,3]],
    ['abc', 'ixy<Esc>a<C-r><C-r>.<Esc>', 'xyxyabc', [0,3]],
    ['abc', 'ixy<Esc>a<C-r>.<C-r>.<Esc>u', 'xyabc', [0,2]],
    ['abc', 'a<C-r>.<Esc>', 'abc', [0,0]],
    ['abc', 'ix<Esc>ay<Left>z<C-r>.<Esc>', 'xzyyabc', [0,2]],
    ['abc', 'ixy<Esc>a<C-r>.<Esc>".p', 'xyxyxyabc', [0,5]],
    ['abc', 'il<Esc>@.', 'labc', [0,1]],
    ['abc def', 'ixw<Esc>0@.', 'wabc def', [0,5]],
    ['abc', '@.', 'abc', [0,0]],
    ['abc', 'qaixy<Esc>".pq@a', 'xyxxyxyyabc', [0,6]],
    ['abc', 'ixy<Esc>:norm ".p<CR>', 'xyxyabc', [0,3]],
    ['abc', 'ixy<Esc>".yl', 'xyabc', [0,1]],
    ['abc', 'ixy<Esc>".D', 'xyabc', [0,1]],
    ['abc', 'ixy<Esc>".Y', 'xyabc', [0,1]],
    ['abc', 'ixy<Esc>q.q', 'xyabc', [0,1]],
    ['abc', 'ia<Esc>a<C-o>".pb<Esc>', 'ababc', [0,1]],
    ['abc', 'ixy<Esc>/b<CR>i<C-r>/<Esc>".p', 'xyabbbc', [0,4]],
    ['abc', 'ixy<Esc>".pgi!<Esc>', 'xyxy!abc', [0,4]],
    ['abc', 'ixy<Esc>".p`[', 'xyxyabc', [0,2]],
    ['abc', 'ixy<Esc>".p`]', 'xyxyabc', [0,4]],
    ['abc', 'ixy<Esc>".p`^', 'xyxyabc', [0,4]],
    ['abc\nd', 'ixy<Esc>j".p', 'xyabc\ndxy', [1,2]],
    ['ab', 'i😀<Esc>".p', '😀😀ab', [0,2]],
    ['ab', 'i😀<Esc>".P', '😀😀ab', [0,0]],
    ['abc', 'i<Esc>".p', 'abc', [0,0]],
    ['abc', 'ixy<Esc>i<Esc>".p', 'xyabc', [0,0]],
    ['abc', 'ixy<Esc>"..p', 'xxyyabc', [0,2]],
    ['abc xy', 'ixy<Esc>/<C-r>.<CR>', 'xyabc xy', [0,6]],
    ['abc xy', 'ixy<Esc>:s/<C-r>./Q/<CR>', 'Qabc xy', [0,0]],
    ['abc xy', 'ixy<Esc>:s/b/<C-r>./<CR>', 'xyaxyc xy', [0,0]],
  ])('`.` es lo último que se escribió: %j con %s', (text, keys, after, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.cursor]).toEqual([after, cursor]);
  });

  it.each<[string, string, string, Pos]>([
    ['abc\ndef\nghi', 'majmbG:delm a<CR>`a', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>`b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>\'b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delmarks ab<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a-z<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a-c<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm c-z<CR>`b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm!<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmAG:delm!<CR>`A', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmAG:delm A<CR>`A', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmAG:delm a-zA-Z<CR>`A', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm a b<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm 1<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm ! a<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm! a<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>d`a', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>xu`a', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'maxjmbG:delm a<CR>u`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm z-a<CR>`b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm a-Z<CR>`b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm b?<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jvjo<Esc>G:delm <<CR>`<', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jvjo<Esc>G:delm <<CR>`>', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jxG:delm .<CR>`.', 'abc\nef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jxG:delm [<CR>`[', 'abc\nef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jiq<Esc>G:delm ^<CR>`^', 'abc\nqdef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jiq<Esc>G:delm ^<CR>gi', 'abc\nqdef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jGgg:delm \'<CR>``', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jGgg:delm `<CR>``', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmb:delm a|d`b<CR>', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmb:2delm a<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'jmaG:g/abc/delm a<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>:\'a<CR>', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>:\'b<CR>', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm<CR>x', 'abc\ndef\nhi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delma<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm"<CR>`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'jxG:delm!<CR>`.', 'abc\nef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jxG:delm!<CR>`[', 'abc\nef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jxG:delm!<CR>`]', 'abc\nef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jxG:delm!<CR>g;', 'abc\nef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jxG:delm .<CR>g;', 'abc\nef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jiq<Esc>G:delm!<CR>gi', 'abc\nqdef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jvj<Esc>gg:delm!<CR>`<', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jvj<Esc>gg:delm!<CR>gv<Esc>', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jvj<Esc>gg:delm <<CR>gv<Esc>', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'jvj<Esc>gg:delm ><CR>`<', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jvj<Esc>gg:delm ><CR>`>', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jlvj<Esc>gg:delm <<CR>`<', 'abc\ndef\nghi', [2,1]],
    ['abc\ndef\nghi', 'jlVj<Esc>gg:delm <<CR>`<', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'jlVj<Esc>gg:delm <<CR>`>', 'abc\ndef\nghi', [2,2]],
    ['abc\ndef\nghi', 'jlVj<Esc>gg:delm <><CR>`>', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'jvj<Esc>gg:delm <<CR>:\'<,\'>d<CR>', 'abc\ndef', [1,0]],
    ['abc\ndef\nghi', 'jvj<Esc>gg:delm <<CR>vjgv<Esc>', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jxG:delm [<CR>`]', 'abc\nef\nghi', [1,0]],
    ['abc\ndef\nghi', 'jxG:delm ]<CR>`[', 'abc\nef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>:\'a,\'bd<CR>', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>y\'a', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>ma`a', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>:\'a<CR>x', 'abc\ndef\nhi', [2,0]],
    ['abc\ndef\nghi', 'majmbGx:delm a b<CR>u`a', 'abc\ndef\nghi', [0,0]],
    ['abc\ndef\nghi', 'majmbG:delm a-<CR>`b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm a-b-c<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm  a  b <CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a-bz<CR>`b', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm 0-9<CR>`b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delm 0-a<CR>`b', 'abc\ndef\nghi', [1,0]],
    ['abc\ndef\nghi', 'majmbG:delmar a<CR>`a', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delmarks! <CR>`a', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'majmbG:delm a<CR>:norm `ax<CR>', 'abc\ndef\nghi', [2,0]],
    ['abc\ndef\nghi', 'maqqgg:delm a<CR>`ax<Esc>qjma@q', 'bc\ndef\nghi', [0,0]],
  ])('`:delmarks`: %j con %s', (text, keys, after, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.cursor]).toEqual([after, cursor]);
  });

  it.each<[string, string, string, Pos]>([
    ['uno', 'ixy<Esc>Aab<C-o>".p', 'xyunoabab', [0,9]],
    ['uno dos', 'ixy<Esc>Aab<C-o>".pcd<Esc>', 'xyuno dosababcd', [0,14]],
    ['uno dos', 'ixy<Esc>Aab<C-o>".Pcd<Esc>', 'xyuno dosaacdbb', [0,12]],
    ['uno dos', 'ixy<Esc>0iab<C-o>".pcd<Esc>', 'abxacdbyuno dos', [0,5]],
    ['uno dos', 'ixy<Esc>0iab<C-o>2".Pcd<Esc>u', 'abababxyuno dos', [0,5]],
    ['uno dos', 'ixy<Esc>Aab<C-o>".pcd<Esc>".p', 'xyuno dosababcdcd', [0,16]],
    ['uno dos', 'ixy<Esc>Aab<C-o>".pcd<Esc>.', 'xyuno dosababccdd', [0,15]],
    ['abc', 'ia<C-o>".p<Esc>', 'aaabc', [0,1]],
    ['abc', 'ia<Esc>a<C-o>".pb<Esc>', 'ababc', [0,1]],
    ['abc', 'ia<C-o>".pb<Esc>".p', 'aabbabc', [0,3]],
  ])('`".p` tras `<C-o>` vuelve a insertar: %j con %s', (text, keys, after, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.cursor]).toEqual([after, cursor]);
  });

  // Lo esperado es lo que dejó Vim 9.1 con `loop.py vim` (Loop 230): sobre una selección, `".p` la borra y vuelve a
  // escribir lo último (con `i`, o con `a` si el cursor quedó antes de lo borrado); `:put .` es `".p` en la columna del
  // cursor, cuando termina la línea de comandos. Sin nada escrito, lo borrado queda y la selección sigue.
  it.each<[string, string, string, Pos, string]>([
    ['abc\ndef', 'Axy<Esc>:put .<CR>', 'abcxyxy\ndef', [0,6], 'normal'],
    ['abc\ndef', 'Axy<Esc>:put! .<CR>', 'abcxxyy\ndef', [0,5], 'normal'],
    ['abc\ndef', 'A<Esc>:put .<CR>', 'abc\ndef', [0,2], 'normal'],
    ['abc\ndef', 'ix<BS>y<Esc>:put .<CR>', 'yyabc\ndef', [0,1], 'normal'],
    ['abc\ndef', 'ia<CR>b<Esc>:put .<CR>', 'a\nba\nbabc\ndef', [2,0], 'normal'],
    ['abc\ndef', 'Axy<Esc>:2put .<CR>', 'abcxy\ndefxy', [1,4], 'normal'],
    ['abc\ndef', 'Axy<Esc>:0put .<CR>', 'abcxxyy\ndef', [0,5], 'normal'],
    ['abc\ndef', 'Axy<Esc>u:put .<CR>', 'abcxy\ndef', [0,4], 'normal'],
    ['abc\ndef', 'A<Esc>".p', 'abc\ndef', [0,2], 'normal'],
    ['abc\ndef', 'Axy<Esc>0vl".p', 'xycxy\ndef', [0,1], 'normal'],
    ['abc\ndef', 'Axy<Esc>0vl".P', 'xycxy\ndef', [0,1], 'normal'],
    ['abc\ndef', 'Axy<Esc>Vj".p', 'xy', [0,1], 'normal'],
    ['abc\ndef', 'Axy<Esc>0v".p', 'xybcxy\ndef', [0,1], 'normal'],
    ['abc\ndef', 'Axy<Esc>0vl2".p', 'xyxycxy\ndef', [0,3], 'normal'],
    ['abc\ndef', 'Axy<Esc>0vl".gp', 'xycxy\ndef', [0,2], 'normal'],
    ['abc\ndef', 'Axy<Esc>0vl".pu', 'abcxy\ndef', [0,0], 'normal'],
    ['abc\ndef', 'Axy<Esc>0vl".p.', 'xxyycxy\ndef', [0,2], 'normal'],
    ['abc\ndef', 'Axy<Esc>$vh".p', 'abcxy\ndef', [0,4], 'normal'],
    ['abc\ndef', 'Axy<Esc>0<C-v>j".p', 'xybcxy\nef', [0,1], 'normal'],
    ['abc\ndef', 'Axy<Esc>0vl".p""p', 'xyabcxy\ndef', [0,3], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>jVj".p', 'axybcxy', [0,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>jVj".P', 'axybcxy', [0,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>jvj$".p', 'abcxy\ndexy', [1,3], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>jvj".p', 'abcxy\ndexy', [1,3], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>v:put .<CR>', 'abcxyxy\ndef\nghi', [0,6], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>Vj:put .<CR>', 'abcxy\ndxyef\nghi', [1,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>Vj:put! .<CR>', 'abcxy\nxydef\nghi', [1,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:3put .<CR>', 'abcxy\ndef\nghixy', [2,4], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>qa:put .<CR>q@a', 'abcxyxyxy\ndef\nghi', [0,8], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .<CR>u', 'abcxy\ndef\nghi', [0,4], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .<CR>.', 'abcxyxyxy\ndef\nghi', [0,8], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>j".p', 'xybcxy\nef\nghi', [0,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>j".P', 'xybcxy\nef\nghi', [0,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>j".pu', 'abcxy\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>j".gp', 'xybcxy\nef\nghi', [0,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>jl2".p', 'xyxycxy\nf\nghi', [0,3], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>j$".p', 'xy\n\nghi', [0,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>j".p.', 'xxyybcxy\nef\nghi', [0,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0<C-v>j".p""p', 'xyabcxy\nefd\nghi', [0,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>"_".p', 'abcxyxy\ndef\nghi', [0,6], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0vl".p"_p', 'xycxy\ndef\nghi', [0,1], 'normal'],
    ['abcd\nef\nghij', 'Axy<Esc>0ll<C-v>jj".p', 'abxydxy\nef\nghj', [0,3], 'normal'],
    ['abcd\nef\nghij', 'Axy<Esc>0ll<C-v>jj".pu', 'abcdxy\nef\nghij', [0,2], 'normal'],
    ['abcd\nef\nghij', 'Axy<Esc>0lll<C-v>jj".p', 'abcxyxy\nef\nghi', [0,4], 'normal'],
    ['abcd\nef\nghij', 'Axy<Esc>0<C-v>jj$".p', 'xy\n\n', [0,1], 'normal'],
    ['abcd\nef\nghij', 'Ax<Esc>jVj".pu', 'abcdx\nef\nghij', [1,0], 'normal'],
    ['abcd\nef\nghij', 'Ax<Esc>jVj".pu<C-r>', 'axbcdx', [0,0], 'normal'],
    ['abcd\nef\nghij', 'Ax<Esc>0vj".p', 'xf\nghij', [0,0], 'normal'],
    ['abcd\nef\nghij', 'Ax<Esc>0vG$".p', 'x', [0,0], 'normal'],
    ['abcd\nef\nghij', 'Ax<Esc>ggVG".p', 'x', [0,0], 'normal'],
    ['abcd\nef\nghij', 'Ax<Esc>ggVG".pu', 'abcdx\nef\nghij', [0,0], 'normal'],
    ['abc\ndef\nghi', '0vl".p', 'c\ndef\nghi', [0,0], 'visual'],
    ['abc\ndef\nghi', '0<C-v>j".p', 'bc\nef\nghi', [0,0], 'visual-block'],
    ['abc\ndef\nghi', 'Axy<Esc>:g/./put .<CR>', 'abcxy\ndef\ngxyxyxyhi', [2,6], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:norm! j<CR>:put .<CR>', 'abcxy\ndefxy\nghi', [1,4], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .|put .<CR>', 'abcxyxyxy\ndef\nghi', [0,8], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .|2<CR>', 'abcxy\ndxyef\nghi', [1,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .|bad<CR>', 'abcxy\ndef\nghi', [0,4], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .<CR>:put .<CR>', 'abcxyxyxy\ndef\nghi', [0,8], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .x<CR>', 'abcxy\ndef\nghi', [0,4], 'normal'],
    ['abc\ndef\nghi', 'ixy<Esc>:put .<CR>u<C-r>', 'xyxyabc\ndef\nghi', [0,2], 'normal'],
    ['abc\ndef\nghi', 'ixy<Esc>Vj:put .<CR>gv', 'xyabc\ndxyef\nghi', [1,1], 'visual-line'],
    ['abc\ndef\nghi', 'Axy<Esc>A<C-o>:put .<CR>z<Esc>', 'abcxyz\ndef\nghi', [0,5], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0vl".p:put .<CR>', 'xyxycxy\ndef\nghi', [0,3], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>"ayy:put a<CR>', 'abcxy\nabcxy\ndef\nghi', [1,0], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>@:', 'abcxy\ndef\nghi', [0,4], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:put .<CR>j@:', 'abcxyxy\ndefxy\nghi', [1,4], 'normal'],
    ['abc\ndef\nghi', 'Vj".p', 'ghi', [0,0], 'visual-line'],
    ['abc\ndef\nghi', 'Vj".pd', '', [0,0], 'normal'],
    ['abc\ndef\nghi', '0vl".pd', '\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', '0vl".p<Esc>u', 'abc\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', '0<C-v>jl".pd', '\nf\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', '$v".p', 'ab\ndef\nghi', [0,1], 'visual'],
    ['a\n\nbc\nd', 'Gvj".Py""p', 'a\n\nbc\n', [3,0], 'normal'],
    ['abc\ndef\nghi', 'eVj".Pd', '', [0,0], 'normal'],
    ['abc\ndef\nghi', 'ev".gPd', 'abdef\nghi', [0,2], 'normal'],
    ['xyz', 'lvh".gp<Esc>', 'z', [0,0], 'normal'],
    ['abc\ndef\nghi', '0Vk".gp~', 'DEF\nghi', [0,0], 'normal'],
    ['uno dos\ntres', 'jvj".Px', 'uno dos\nes', [1,0], 'normal'],
    ['abc\ndef\nghi', 'jvG".gP~', 'abc\nHI', [1,0], 'normal'],
    ['abc\ndef\nghi', '0vgg".P<Esc>', 'bc\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', '0<C-v>j".gPx', '\nef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'eVj".p<Esc>', 'ghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'lviw".Py""p', '\n\ndef\nghi', [0,0], 'normal'],
    ['uno dos\ntres', 'lvG".Po', 'ures', [0,1], 'visual'],
    ['abc\ndef\nghi', 'v".gP', 'bc\ndef\nghi', [0,1], 'visual'],
    ['a\n\nbc\nd', 'lvl".gp~', '\nbc\nd', [0,0], 'normal'],
    ['uno dos\ntres', '<C-v>jl".gPx', 'dos\nes', [0,0], 'normal'],
    ['xyz', 'eVk".p', '', [0,0], 'visual-line'],
    ['uno dos\ntres', 'Glvh".gP', 'uno dos\nes', [1,1], 'visual'],
    ['abc\ndef\nghi', '2lvh".p', 'a\ndef\nghi', [0,0], 'visual'],
    ['xyz', '0<C-v>jl".gPx', '', [0,0], 'normal'],
    ['uno dos\ntres', '2lvl".Py""p', 'unddos\ntres', [0,3], 'normal'],
    ['a\n\nbc\nd', 'jviw".pd', 'a\nc\nd', [1,0], 'normal'],
    ['xyz', '$v".py""p', 'xyy', [0,2], 'normal'],
    ['uno dos\ntres', 'lVj".gpx', '', [0,0], 'normal'],
    ['uno dos\ntres', 'lvk".gp""p', 'undos\ntres', [0,1], 'normal'],
    ['uno dos\ntres', 'jv".gPx', 'uno dos\ns', [1,0], 'normal'],
    ['abc\ndef\nghi', 'vG".P', 'hi', [0,0], 'visual'],
    ['abc\ndef\nghi', '0Vk".Px', 'ghi', [0,0], 'normal'],
    ['uno dos\ntres', '$vl".gP""p', 'uno dos\nes', [0,6], 'normal'],
    ['uno dos\ntres', '2lVk".gPy""p', 'tres\ntres', [1,0], 'normal'],
    ['uno dos\ntres', 'evk".p~', 'un dos\ntres', [0,2], 'normal'],
    ['a\n\nbc\nd', 'Glvh".P""p', 'a\n\nbc\n', [3,0], 'normal'],
    ['a\n\nbc\nd', '2lvG".gP~', '', [0,0], 'normal'],
    ['uno dos\ntres', 'eV".gpx', '', [0,0], 'normal'],
    ['a\n\nbc\nd', '0vh".P<Esc>', '\n\nbc\nd', [0,0], 'normal'],
    ['abc\ndef\nghi', 'jlvh".p~', 'abc\nF\nghi', [1,0], 'normal'],
    ['abc\ndef\nghi', '0<C-v>jl".P""p', '\nf\nghi', [0,0], 'normal'],
    ['xyz', 'Gv".gPx', '', [0,0], 'normal'],
    ['a\n\nbc\nd', '0v$".gP', '\nbc\nd', [0,0], 'visual'],
    ['abc\ndef\nghi', '2lvG".Pu', 'abhi', [0,2], 'normal'],
    ['uno dos\ntres', '0V".px', '', [0,0], 'normal'],
    ['abc\ndef\nghi', 'lviw".P', '\ndef\nghi', [0,0], 'visual'],
    ['a\n\nbc\nd', 'e<C-v>jl".P~', 'a\n\nB\nd', [2,0], 'normal'],
    ['abc\ndef\nghi', '0v".gP~', 'BC\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', '$vG".gPy""p', 'abhhii', [0,4], 'normal'],
    ['a\n\nbc\nd', 'GVj".Py""p', 'a\n\nbc\nbc', [3,0], 'normal'],
    ['uno dos\ntres', 'l<C-v>j".gP~', 'uO dos\ntes', [0,1], 'normal'],
    ['xyz', 'lvG".py""p', 'zz', [0,1], 'normal'],
    ['a\n\nbc\nd', 'Gv$".gPy""p', 'a\n\nbc\n', [3,0], 'normal'],
    ['a\n\nbc\nd', 'jvk".gpy""p', 'bcc\nd\nd', [0,2], 'normal'],
    ['xyz', 'G<C-v>jl".P""p', '', [0,0], 'normal'],
    ['uno dos\ntres', 'evk".gPy""p', 'un  ddos\ntres', [0,4], 'normal'],
    ['abc\ndef\nghi', '2l<C-v>j".p""p', 'ac\ndfe\nghi', [0,1], 'normal'],
    ['a\n\nbc\nd', '$v".gpo', '\n\nbc\nd', [0,0], 'visual'],
    ['uno dos\ntres', 'lvG".gPx', 'us', [0,1], 'normal'],
    ['uno dos\ntres', 'GVj".gPo', 'uno dos', [0,0], 'visual-line'],
    ['xyz', 'lV".gP""p', 'xyz', [0,0], 'normal'],
    ['abc\ndef\nghi', 'evk".gP~', 'ab\ndef\nghi', [0,1], 'normal'],
    ['uno dos\ntres', '<C-v>j".po', 'no dos\nres', [0,0], 'visual-block'],
    ['a\n\nbc\nd', 'G<C-v>jl".gpx', 'a\n\nbc\n', [3,0], 'normal'],
    ['a\n\nbc\nd', 'Gvh".pu', 'a\n\nbc\n', [3,0], 'normal'],
    ['xyz', '$v".gP""p', 'xyz', [0,2], 'normal'],
    ['a\n\nbc\nd', 'Gvl".gpd', 'a\n\nbc\n', [3,0], 'normal'],
    ['xyz', 'GV".pu', '', [0,0], 'normal'],
    ['abc\ndef\nghi', 'lvj".P', 'af\nghi', [0,1], 'visual'],
    ['uno dos\ntres', '0<C-v>j".gP', 'no dos\nres', [0,1], 'visual-block'],
    ['abc\ndef\nghi', 'v".gpu', 'bc\ndef\nghi', [0,0], 'normal'],
    ['uno dos\ntres', 'eV".py""p', 'tres\ntres', [1,0], 'normal'],
    ['a\n\nbc\nd', 'j<C-v>j".pd', 'a\n\nc\nd', [1,0], 'normal'],
    ['xyz', 'jvk".gp""p', 'x', [0,0], 'normal'],
    ['abc\ndef\nghi', '0Vk".P<Esc>', 'def\nghi', [0,0], 'normal'],
    ['uno dos\ntres', '2lvj".p~', 'unS', [0,2], 'normal'],
    ['uno dos\ntres', '2lvG".gPo', 'unres', [0,2], 'visual'],
    ['uno dos\ntres', '0v$".Px', 'res', [0,0], 'normal'],
    ['a\n\nbc\nd', '2lv$".gpy""p', '\n\nbc\nd', [0,0], 'normal'],
    ['abc\ndef\nghi', 'v".P', 'bc\ndef\nghi', [0,0], 'visual'],
    ['uno dos\ntres', '0vj".gPy""p', 'rrees', [0,2], 'normal'],
    ['abc\ndef\nghi', 'GVj".gPd', 'abc', [0,0], 'normal'],
    ['uno dos\ntres', '2lV".Pd', '', [0,0], 'normal'],
    ['a\n\nbc\nd', '2lvk".gP~', '\n\nbc\nd', [0,0], 'normal'],
    ['abc\ndef\nghi', 'eV".pu', 'def\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', '$lvh".gpu', 'a\ndef\nghi', [0,0], 'normal'],
    ['xyz', '0viw".P~', '', [0,0], 'normal'],
    ['a\n\nbc\nd', 'elvh".p<Esc>', 'a\n\n\nd', [2,0], 'normal'],
    ['a\n\nbc\nd', 'vh".gp""p', 'a\nbc\nd', [0,0], 'normal'],
    ['uno dos\ntres', 'jV".gp<Esc>', 'uno dos', [0,1], 'normal'],
    ['xyz', 'Vk".gPd', '', [0,0], 'normal'],
    ['abc\ndef\nghi', 'viw".gPo', '\ndef\nghi', [0,0], 'visual'],
    ['xyz', 'lvh".p""p', 'xy', [0,1], 'normal'],
    ['abc\ndef\nghi', 'Glvh".gpy""p', 'abc\ndef\ni', [2,0], 'normal'],
    ['uno dos\ntres', 'jVk".gpo', '', [0,0], 'visual-line'],
    ['abc\ndef\nghi', '$<C-v>jl".px', 'a\nde\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', '$vk".gPx', 'abdef\nghi', [0,2], 'normal'],
    ['uno dos\ntres', 'e<C-v>j".Py""p', 'un  dos\ntrs', [0,3], 'normal'],
    ['xyz', '2lviw".p<Esc>', '', [0,0], 'normal'],
    ['xyz', 'lV".gPo', '', [0,0], 'visual-line'],
    ['abc\ndef\nghi', 'jvj".py""p', 'abc\nhhi', [1,1], 'normal'],
    ['uno dos\ntres', 'lvl".p~', 'u dos\ntres', [0,1], 'normal'],
    ['xyz', 'G<C-v>j".Pd', 'z', [0,0], 'normal'],
    ['a\n\nbc\nd', '2lvG".Px', '', [0,0], 'normal'],
    ['abc\ndef\nghi', '0v".gP""p', 'a\ndef\nghi', [0,0], 'normal'],
    ['uno dos\ntres', 'evh".Pu', 'u dos\ntres', [0,1], 'normal'],
    ['abc\ndef\nghi', 'lvgg".gPo', 'c\ndef\nghi', [0,1], 'visual'],
    ['uno dos\ntres', 'ev$".px', 'unres', [0,2], 'normal'],
    ['xyz', 'ev".p""p', 'xz', [0,1], 'normal'],
    ['a\n\nbc\nd', '0Vj".gPy""p', 'bc\nbc\nd', [1,0], 'normal'],
    ['uno dos\ntres', 'Gvl".p""p', 'uno dos\ntrs', [1,1], 'normal'],
    ['uno dos\ntres', 'Glvh".gp""p', 'uno dos\netr', [1,2], 'normal'],
    ['abc\ndef\nghi', 'evG".gp<Esc>', 'abhi', [0,3], 'normal'],
    ['abc\ndef\nghi', 'jlvh".pu', 'abc\nf\nghi', [1,0], 'normal'],
    ['uno dos\ntres', '0vG".gpo', 'res', [0,0], 'visual'],
    ['abc\ndef\nghi', 'lvgg".gpy""p', 'c\n\ndef\nghi', [0,0], 'normal'],
    ['xyz', 'jv".gPu', 'yz', [0,0], 'normal'],
    ['abc\ndef\nghi', 'l<C-v>jl".gP<Esc>', 'a\nd\nghi', [0,0], 'normal'],
    ['a\n\nbc\nd', '0v".p~', '\n\nbc\nd', [0,0], 'normal'],
    ['xyz', 'lVk".gp', '', [0,0], 'visual-line'],
    ['xyz', 'lv$".gP~', 'x', [0,0], 'normal'],
    ['a\n\nbc\nd', 'lviw".po', '\n\nbc\nd', [0,0], 'visual'],
    ['uno dos\ntres', 'lvj".p', 'ues', [0,1], 'visual'],
    ['abc\ndef\nghi', '0viw".gP""p', 'abcdef\nghi', [0,2], 'normal'],
    ['xyz', 'Gv$".gpy""p', '', [0,0], 'normal'],
    ['uno dos\ntres', '$v$".P~', 'uno doTres', [0,6], 'normal'],
    ['a\n\nbc\nd', 'G<C-v>j".pd', 'a\n\nbc\n', [3,0], 'normal'],
    ['xyz', 'viw".p~', '', [0,0], 'normal'],
    ['uno dos\ntres', '$viw".P~', 'uno \ntres', [0,3], 'normal'],
    ['xyz', '$V".pd', '', [0,0], 'normal'],
    ['abc\ndef\nghi', 'Gvj".Po', 'abc\ndef\nhi', [2,0], 'visual'],
    ['abc\ndef\nghi', 'lvh".gPu', 'c\ndef\nghi', [0,0], 'normal'],
    ['uno dos\ntres', '2lvl".p""p', 'uno os\ntres', [0,3], 'normal'],
    ['xyz', '2lvk".p', 'xy', [0,1], 'visual'],
    ['abc\ndef\nghi', '$Vj".p<Esc>', 'ghi', [0,0], 'normal'],
    ['a\n\nbc\nd', '0vG".gP', '', [0,0], 'visual'],
    ['xyz', '$vl".pu', 'xy', [0,1], 'normal'],
    ['a\n\nbc\nd', '0vk".gpo', '\n\nbc\nd', [0,0], 'visual'],
    ['uno dos\ntres', 'Gvk".pu', 'res', [0,0], 'normal'],
    ['uno dos\ntres', '0vh".p""p', 'uo dos\ntres', [0,0], 'normal'],
    ['uno dos\ntres', '0Vk".gPy""p', 'tres\ntres', [1,0], 'normal'],
    ['xyz', 'e<C-v>jl".gP~', 'xy', [0,1], 'normal'],
    ['uno dos\ntres', 'Gvl".p~', 'uno dos\nEs', [1,0], 'normal'],
    ['xyz', '$vh".P~', 'X', [0,0], 'normal'],
    ['uno dos\ntres', 'j<C-v>j".pd', 'uno dos\nes', [1,0], 'normal'],
    ['a\n\nbc\nd', 'jvh".gp""p', 'a\n\n\nd', [1,0], 'normal'],
    ['abc\ndef\nghi', 'lv".gP<Esc>', 'ac\ndef\nghi', [0,1], 'normal'],
    ['a\n\nbc\nd', '$vl".P', '\nbc\nd', [0,0], 'visual'],
    ['a\n\nbc\nd', 'lviw".P<Esc>', '\n\nbc\nd', [0,0], 'normal'],
    ['abc\ndef\nghi', 'Gv$".p', 'abc\ndef\n', [2,0], 'visual'],
    ['abc\ndef\nghi', 'vh".gp', 'bc\ndef\nghi', [0,1], 'visual'],
    ['abc\ndef\nghi', '2lvh".gP""p', 'abcdef\nghi', [0,2], 'normal'],
    ['xyz', '0vk".gPx', '', [0,0], 'normal'],
    ['a\n\nbc\nd', '2l<C-v>jl".P', '\n\nbc\nd', [0,0], 'visual-block'],
    ['uno dos\ntres', 'lVk".py""p', 'tres\ntres', [1,0], 'normal'],
    ['uno dos\ntres', '0lvh".gPd', 'odos\ntres', [0,1], 'normal'],
    ['uno dos\ntres', 'GVk".gp<Esc>', '', [0,0], 'normal'],
    ['xyz', '2lV".gP~', '', [0,0], 'normal'],
    ['uno dos\ntres', '$V".gP""p', 'uno dos', [0,0], 'normal'],
    ['xyz', '2lv$".P""p', 'x', [0,0], 'normal'],
    ['uno dos\ntres', '$Vj".gp', '', [0,0], 'visual-line'],
    ['abc\ndef\nghi', 'eVk".gPy""p', 'def\ndef\nghi', [1,0], 'normal'],
    ['xyz', 'l<C-v>j".pu', 'xz', [0,1], 'normal'],
    ['xyz', 'vh".P', 'yz', [0,0], 'visual'],
    ['a\n\nbc\nd', 'jviw".gPo', 'a\nbc\nd', [1,0], 'visual'],
    ['uno dos\ntres', 'Gvh".gpd', 'uno dos\ns', [1,0], 'normal'],
    ['uno dos\ntres', '2lvgg".gP', ' dos\ntres', [0,1], 'visual'],
    ['a\n\nbc\nd', '<C-v>j".gP~', '\n\nbc\nd', [0,0], 'normal'],
    ['a\n\nbc\nd', 'eVk".gpy""p', 'a\nd\nd', [2,0], 'normal'],
    ['uno dos\ntres', 'lvgg".p', 'o dos\ntres', [0,0], 'visual'],
    ['xyz', 'lviw".Px', '', [0,0], 'normal'],
    ['uno dos\ntres', 'lvh".Pd', 'dos\ntres', [0,0], 'normal'],
    ['abc\ndef\nghi', 'eVj".Px', '', [0,0], 'normal'],
    ['uno dos\ntres', '0V".pd', '', [0,0], 'normal'],
    ['a\n\nbc\nd', 'Gvl".gp<Esc>', 'a\n\nbc\n', [3,0], 'normal'],
    ['uno dos\ntres', '$<C-v>j".gp<Esc>', 'uno \ntres', [0,3], 'normal'],
    ['abc\ndef\nghi', 'l<C-v>j".gPx', 'a\ndf\nghi', [0,0], 'normal'],
    ['a\n\nbc\nd', '0vG".gpx', '', [0,0], 'normal'],
    ['xyz', 'Vk".py""p', '\n', [1,0], 'normal'],
    ['abc\ndef\nghi', '2lV".gpu', 'def\nghi', [0,0], 'normal'],
    ['uno dos\ntres', 'lvl".gpu', 'u dos\ntres', [0,1], 'normal'],
    ['a\n\nbc\nd', 'jvk".P""p', '', [0,0], 'normal'],
    ['xyz', '0vh".Po', 'yz', [0,0], 'visual'],
    ['abc\ndef\nghi', 'GV".gPy""p', 'abc\ndef\ndef', [2,0], 'normal'],
    ['uno dos\ntres', '$Vk".gp<Esc>', 'tres', [0,1], 'normal'],
    ['abc\ndef\nghi', 'G<C-v>j".p""p', 'abc\ndef\ngi', [2,0], 'normal'],
    ['abc\ndef\nghi', 'vh".gPy""p', 'bbcc\ndef\nghi', [0,2], 'normal'],
    ['xyz', '$vl".Px', 'x', [0,0], 'normal'],
    ['abc\ndef\nghi', 'ev$".gP<Esc>', 'abdef\nghi', [0,3], 'normal'],
    ['a\n\nbc\nd', 'jlvh".pd', 'a\nc\nd', [1,0], 'normal'],
    ['xyz', '0V".gpy""p', '\n', [1,0], 'normal'],
    ['xyz', 'jv".Py""p', 'yyz', [0,1], 'normal'],
    ['xyz', 'vk".Po', 'yz', [0,0], 'visual'],
    ['xyz', 'evgg".gpx', '', [0,0], 'normal'],
    ['uno dos\ntres', 'eviw".px', 'dos\ntres', [0,0], 'normal'],
    ['a\n\nbc\nd', '2llvh".p""p', 'a\nbc\nd', [0,0], 'normal'],
    ['xyz', 'GV".gpo', '', [0,0], 'visual-line'],
    ['uno dos\ntres', 'vG".p~', 'Res', [0,0], 'normal'],
    ['abc\ndef\nghi', '2lvgg".pu', '\ndef\nghi', [0,0], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'Axy<Esc>j<C-v>j".p.', 'uno dosxy\n  trexyxy\ncuatrnco', [1,8], 'normal'],
    ['abc\ndef\nghi', 'kv".gpuu', 'bc\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'jggVG".Pu', '', [0,0], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'ia<Esc>$V:put .|put! .<CR>j.', 'aaauno dos\n a tres\ncuatro cinco', [1,1], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'oq r<Esc>e<C-v>j".p', 'uno dos\nq r\n  treq r\ncuatr cinco', [2,7], 'normal'],
    ['a\n\nbc\nd', '3ib<Esc>2lggVG".P.', 'bb', [0,0], 'normal'],
    ['abc\ndef\nghi', 'ia<Esc>j:0put .<CR>', 'aaabc\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'i1<CR>2<Esc>kv2".p.', '1\n21\n1\n21\n22\n2abc\ndef\nghi', [4,0], 'normal'],
    ['a\n\nbc\nd', '0viw".gP""p', 'a\nbc\nd', [0,0], 'normal'],
    ['abc\ndef\nghi', 'i1<CR>2<Esc>l<C-v>j$".p.', '1\n21\n21\n2\nd\nghi', [3,0], 'normal'],
    ['xyz', 'lvjl".px', '', [0,0], 'normal'],
    ['a\n\nbc\nd', 'cwzz<Esc>0<C-v>j$".P.', 'zzzz\n\nbc\nd', [0,2], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>jviw".p.', 'zz\nzzzz\nghi', [1,2], 'normal'],
    ['a\n\nbc\nd', 'oq r<Esc>V:put .<CR>.', 'a\nqq rq r r\n\nbc\nd', [1,6], 'normal'],
    ['abc\ndef\nghi', '3ib<Esc>eVj".gpj.', 'bbghi', [0,1], 'normal'],
    ['xyz', 'oq r<Esc>GggVG".gpuu', 'xyz', [0,0], 'normal'],
    ['a\n\nbc\nd', 'jv".gPx', 'a\n\nd', [1,0], 'normal'],
    ['xyz', '3ib<Esc>j<C-v>jl".puu', 'xyz', [0,0], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>0vjl".gPu', 'zz\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'i1<CR>2<Esc>0<C-v>j$".P.', '1\n1\n1\n22\n\nghi', [3,0], 'normal'],
    ['a\n\nbc\nd', 'ia<Esc>lggVG".pu', 'aa\n\nbc\nd', [0,0], 'normal'],
    ['a\n\nbc\nd', 'cwzz<Esc>wv".gPj.', 'zz\nzzbc\nzzd', [2,1], 'normal'],
    ['abc\ndef\nghi', 'i1<CR>2<Esc>0:g/./put .<CR>j.', '1\n2abc\ndef\ng1\n21\n21\n21\n21\n2hi', [8,0], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'cwzz<Esc>j<C-v>j$".pj.', 'zz dos\n zz\nczz', [2,2], 'normal'],
    ['xyz', 'ak<BS>m<Esc>v$".px', 'x', [0,0], 'normal'],
    ['a\n\nbc\nd', 'ak<BS>m<Esc>0vj".gpx', 'mc\nd', [0,1], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'I- <Esc>lvG".pu', '- uno dos\n  tres\ncuatro cinco', [0,2], 'normal'],
    ['a\n\nbc\nd', 'cwzz<Esc>$v$".pu<C-r>', 'zzz\nbc\nd', [0,1], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'ak<BS>m<Esc>$:0put .<CR>u.', 'umno doms\n  tres\ncuatro cinco', [0,7], 'normal'],
    ['abc\ndef\nghi', 'i1<CR>2<Esc>lV:g/./put .<CR>u', '1\n2abc\ndef\nghi', [1,1], 'normal'],
    ['xyz', 'I- <Esc>j:$put .<CR>j.', '- - - xyz', [0,5], 'normal'],
    ['xyz', 'Axy<Esc>j<C-v>jl".gpu.', 'xyzxyxy', [0,6], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'Axy<Esc>ggviw".gP.', 'xyxy dosxy\n  tres\ncuatro cinco', [0,3], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'I- <Esc><C-v>j".P', '-- uno dos\n tres\ncuatro cinco', [0,2], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', '3ib<Esc>2lv$".pj.', 'bbbub  tres\ncuatbro cinco', [1,4], 'normal'],
    ['xyz', '3ib<Esc>$vj2".p', 'bbbxybb', [0,6], 'normal'],
    ['xyz', 'I- <Esc>l:0put .<CR>.', '- --  xyz', [0,4], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'ak<BS>m<Esc>ggggVG".Px', '', [0,0], 'normal'],
    ['a\n\nbc\nd', 'i1<CR>2<Esc>lV".gPuu', 'a\n\nbc\nd', [0,0], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>0vj:put .|put! .<CR>""p', 'zz\ndzzzabczef\nghi', [1,6], 'normal'],
    ['a\n\nbc\nd', 'i1<CR>2<Esc>l:0put .<CR>u.', '1\n21\n2a\n\nbc\nd', [1,0], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'cwzz<Esc><C-v>jl".px', 'zzdos\n res\ncuatro cinco', [0,2], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'ia<Esc>lv$".gpuu', 'uno dos\n  tres\ncuatro cinco', [0,0], 'normal'],
    ['xyz', 'i1<CR>2<Esc>G:2put .<CR>u', '1\n2xyz', [1,1], 'normal'],
    ['xyz', 'ak<BS>m<Esc>wv".pu', 'xmyz', [0,3], 'normal'],
    ['a\n\nbc\nd', 'i1<CR>2<Esc>e<C-v>jl".pj.', '1\n1\n2\n1\n2\nbc\nd', [4,0], 'normal'],
    ['xyz', 'ia<Esc>G<C-v>j".pu.', 'aaxyz', [0,0], 'normal'],
    ['a\n\nbc\nd', 'ak<BS>m<Esc>ggV:put .<CR>u.', 'amm\n\nbc\nd', [0,2], 'normal'],
    ['abc\ndef\nghi', '3ib<Esc>jvj".pj.', 'bbbabc\ndebb', [1,3], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>0Vj".gpuu', 'abc\ndef\nghi', [0,0], 'normal'],
    ['a\n\nbc\nd', 'cwzz<Esc>jggVG2".pj.', 'zzzzzzzz', [0,6], 'normal'],
    ['a\n\nbc\nd', 'i1<CR>2<Esc>Gv$".pj.', '1\n2a\n\nbc\n1\n1\n22', [6,0], 'normal'],
    ['a\n\nbc\nd', 'I- <Esc>$vj:g/./put .<CR>', '--  a\n\nbc\nd', [0,2], 'normal'],
    ['xyz', 'Axy<Esc>lv".p""p', 'xyzxxyy', [0,6], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>GV".puu', 'abc\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'i1<CR>2<Esc>lv$".gPu', '1\n2abc\ndef\nghi', [1,1], 'normal'],
    ['a\n\nbc\nd', 'ia<Esc>Gv$".p', 'aa\n\nbc\na', [3,0], 'normal'],
    ['abc\ndef\nghi', 'G:put .|put! .<CR>uu', 'abc\ndef\nghi', [2,0], 'normal'],
    ['abc\ndef\nghi', '3ib<Esc>kviw".p', 'b\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'oq r<Esc>lV:put .|put! .<CR>u<C-r>', 'abc\nqq q rr r\ndef\nghi', [1,1], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>:2put .<CR>x', 'zz\ndezf\nghi', [1,3], 'normal'],
    ['xyz', 'cwzz<Esc>jV:g/./put .<CR>', 'zzzz', [0,2], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'Axy<Esc>ggvj:put .<CR>""p', 'uno dosxy\n xy tres\ncuatro cinco', [1,2], 'normal'],
    ['a\n\nbc\nd', 'ia<Esc>e<C-v>j2".px', 'a\n\nbc\nd', [0,0], 'normal'],
    ['a\n\nbc\nd', 'i1<CR>2<Esc>j:put .|put! .<CR>u<C-r>', '1\n2a\n1\n1\n22\nbc\nd', [2,0], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>kggVG".p', 'zz', [0,1], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'cwzz<Esc>0:2put .<CR>u.', 'zz dos\n  zztres\ncuatro cinco', [1,3], 'normal'],
    ['abc\ndef\nghi', 'oq r<Esc>lvl".pu<C-r>', 'abc\nq q rdef\nghi', [1,2], 'normal'],
    ['xyz', 'ia<Esc>wV2".pj.', 'aaaa', [0,2], 'normal'],
    ['xyz', 'Gvj:put .|put! .<CR>j.', 'xyz', [0,0], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'ia<Esc>kV".puu', 'uno dos\n  tres\ncuatro cinco', [0,0], 'normal'],
    ['xyz', 'I- <Esc>evj:put .<CR>j.', '- xyz- - ', [0,8], 'normal'],
    ['xyz', 'Axy<Esc>vl".gPuu', 'xyz', [0,2], 'normal'],
    ['a\n\nbc\nd', 'oq r<Esc>kvl".px', 'q q r\n\nbc\nd', [0,2], 'normal'],
    ['a\n\nbc\nd', 'cwzz<Esc>lV:put .|put! .<CR>j.', 'zzzzzz\nzz\nbc\nd', [1,1], 'normal'],
    ['abc\ndef\nghi', 'I- <Esc>e:0put .<CR>u', '- abc\ndef\nghi', [0,4], 'normal'],
    ['abc\ndef\nghi', 'oq r<Esc>GggVG".gp', 'q r', [0,2], 'normal'],
    ['xyz', 'oq r<Esc>jV:put .<CR>u<C-r>', 'xyz\nqq r r', [1,1], 'normal'],
    ['a\n\nbc\nd', '3ib<Esc>jggVG".gP""p', 'b\nbbba\n\nbc\nd', [1,0], 'normal'],
    ['xyz', 'jvj".gp""p', 'x', [0,0], 'normal'],
    ['a\n\nbc\nd', 'Axy<Esc>0V:put .<CR>.', 'axyxyxy\n\nbc\nd', [0,4], 'normal'],
    ['xyz', 'ev".gpx', 'xy', [0,1], 'normal'],
    ['abc\ndef\nghi', 'I- <Esc>kv$".puu', 'abc\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'oq r<Esc>V".pu.', 'abc\nq rq r\ndef\nghi', [1,2], 'normal'],
    ['xyz', 'oq r<Esc>vjl".gPu<C-r>', 'xyz\nq q r', [1,2], 'normal'],
    ['a\n\nbc\nd', 'i1<CR>2<Esc>e<C-v>j".P.', '1\n1\n1\n22\n\nbc\nd', [3,0], 'normal'],
    ['a\n\nbc\nd', 'ak<BS>m<Esc>vl".px', 'a\nbc\nd', [0,0], 'normal'],
    ['xyz', 'ak<BS>m<Esc>$Vj".px', '', [0,0], 'normal'],
    ['abc\ndef\nghi', 'cwzz<Esc>$ggVG".px', 'z', [0,0], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>qa:put .<CR>q:2,3norm @a<CR>', 'abc defxyxy\ngxyhi jkl\nmxyn', [2,2], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>qa:put .<CR>q:g/./norm @a<CR>', 'axybc defxyxy\ngxyhi jkl\nmxyn', [2,2], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>qa:put .<CR>jq:norm 2@a<CR>', 'abc defxyxy\nghi jklxy\nmnxy', [2,3], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>qa:put .<CR>q:norm @ax<CR>', 'abc defxyxyx\nghi jkl\nmn', [0,11], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>qa:put .<CR>0q:norm @a<CR>', 'axybc defxyxy\nghi jkl\nmn', [0,0], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>qa:put .<CR>q:2,3norm @a<CR>u', 'abc defxyxy\nghi jkl\nmn', [1,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>$vh".p`>', 'abcxy\ndef\nghi', [0,4], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>jlvk".p`>', 'abcxxy\nghi', [1,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0vlo".p`>', 'xycxy\ndef\nghi', [0,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc><C-v>jlo".p`>', 'abcxy\ndef\nghi', [1,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>j<C-v>kl".p`>', 'abxy\nde\nghi', [1,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>lvjo".pgv', 'abcxxyghi', [0,5], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>$vh".p`<', 'abcxy\ndef\nghi', [0,2], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>jlvk".p`<', 'abcxxy\nghi', [0,3], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0vlo".pgv<Esc>', 'xycxy\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>j<C-v>kl".pgv<Esc>', 'abxy\nde\nghi', [0,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0vl".p`>', 'xycxy\ndef\nghi', [0,0], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>0vl".pgv<Esc>', 'xycxy\ndef\nghi', [0,0], 'normal'],
    ['uno dos\n  tres\ncuatro cinco', 'Axy<Esc>2lvjo".gPgv', 'uno dosxxycuatro cinco', [0,10], 'normal'],
    ['xyzw\nñab', 'Aq<Esc>0ll:2put .<CR>', 'xyzwq\nñaqb', [1,2], 'normal'],
    ['xyzw\nñab', 'Aq<Esc>0ll:2put! .<CR>', 'xyzwq\nñqab', [1,1], 'normal'],
    ['ñandú\nabcdef', 'Aq<Esc>j$:1put .<CR>', 'ñandúqq\nabcdef', [0,5], 'normal'],
    ['x😀y\nz😀w', '3ib<Esc>2l:%put .<CR>.', 'bbbx😀y\nz😀bbw', [1,4], 'normal'],
    ['ñandú\nabcdef', 'Aq<Esc>j3l:1put .<CR>', 'ñandúqq\nabcdef', [0,5], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>:g/./put .<CR>u', 'abcxy\ndef\nghi', [2,1], 'normal'],
    ['abc\ndef\nghi', 'Axy<Esc>qa:put .<CR>jq2@a', 'abcxyxy\ndefxy\nghixy', [2,4], 'normal'],
    ['xyz', '3ib<Esc><C-v>j".px', 'bbxyz', [0,2], 'normal'],
    ['abc def\nghi jkl\nmn', 'iñ<Esc>0Vj".px', 'mn', [0,0], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'Axy<Esc><C-v>klo".gp.', 'ñandú síxxyxy\nabcdef\nx😀y', [0,12], 'normal'],
    ['a\n\nbc', '3ib<Esc>lvlo".gp.', 'bbbbb\nbc', [0,4], 'normal'],
    ['xyz', 'Axy<Esc>2lvlo".Pu', 'xyzxy', [0,4], 'normal'],
    ['abc def\nghi jkl\nmn', 'cwzz<Esc>lqa:put .<CR>jq:norm @a<CR>', 'zz zzdef\nghi jzzkl\nmn', [2,1], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'a😀<Esc>jvl2".p.', 'ñ😀andú sí\na😀😀😀😀def\nx😀y', [1,5], 'normal'],
    ['a\n\nbc', 'a😀<Esc>0<C-v>j".gpx', '😀\n\nbc', [0,0], 'normal'],
    ['xyz', 'iñ<Esc>Gqa:put .<CR>q:2,3norm @a<CR>.', 'ñññxyz', [0,2], 'normal'],
    ['a\n\nbc', 'cwzz<Esc>$<C-v>j".gpy\'>', 'zz\n\nbc', [0,0], 'normal'],
    ['xyz', 'I- <Esc>k<C-v>j".gpx', '-- yz', [0,3], 'normal'],
    ['xyz', 'iñ<Esc>Gqa:put .<CR>q:g/./norm @a<CR>u.', 'ñññxyz', [0,2], 'normal'],
    ['abc def\nghi jkl\nmn', 'I- <Esc>V".gpx', '- hi jkl\nmn', [0,2], 'normal'],
    ['abc def\nghi jkl\nmn', 'iñ<Esc>0:%put .<CR>u', 'ñabc def\nghi jkl\nmn', [2,1], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'a😀<Esc>lviw2".p`>', 'ñ😀😀😀 sí\nabcdef\nx😀y', [0,3], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'I- <Esc>e<C-v>klo".Pd\'>', 'abcdef\nx😀y', [0,0], 'normal'],
    ['abc def\nghi jkl\nmn', 'cwzz<Esc>0viw2".pgvd', 'zzz def\nghi jkl\nmn', [0,0], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'iñ<Esc>k:put .<CR>', 'ñññandú sí\nabcdef\nx😀y', [0,1], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', '3ib<Esc>jvh2".p.', 'bbbñandú sí\nabbbbdef\nx😀y', [1,3], 'normal'],
    ['abc def\nghi jkl\nmn', 'I- <Esc>G:g/./put .<CR>u', '- abc def\nghi jkl\nmn', [2,1], 'normal'],
    ['xyz', 'I- <Esc>2l:g/./put .<CR>.', '-- -  xyz', [0,4], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'a😀<Esc>lvk".pd\'>', 'abcdef\nx😀y', [0,0], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', '3ib<Esc><C-v>jl".pgv<Esc>', 'bbbandú sí\nabef\nx😀y', [0,2], 'normal'],
    ['xyz', 'iñ<Esc>jvlo".pgvd', 'z', [0,0], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>lvk".pu', 'abc defxy\nghi jkl\nmn', [0,8], 'normal'],
    ['a\n\nbc', 'cwzz<Esc>e:put! .<CR>u<C-r>', 'zz\n\nbzzc', [2,1], 'normal'],
    ['xyz', 'a😀<Esc>evh2".py\'>', 'x😀😀😀', [0,0], 'normal'],
    ['a\n\nbc', 'I- <Esc>e:%put .<CR>x', '- a\n\nbc-', [2,2], 'normal'],
    ['xyz', '3ib<Esc>eqa:put .<CR>jq:norm @a<CR>x', 'bbbxyzb', [0,6], 'normal'],
    ['a\n\nbc', '3ib<Esc>:2put .<CR>x', 'bbba\n\nbc', [1,0], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'cwzz<Esc>e:put .<CR>.', 'zz sízzzz\nabcdef\nx😀y', [0,8], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'cwzz<Esc>jviw".gp.', 'zz sí\nzzzz\nx😀y', [1,2], 'normal'],
    ['xyz', 'I- <Esc>wvh".pgv<Esc>', '-- yz', [0,1], 'normal'],
    ['abc def\nghi jkl\nmn', '3ib<Esc>lqa:put .<CR>jq:norm @a<CR>u', 'bbbabbc def\nghi jkl\nmn', [1,5], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'Axy<Esc>wvlo".p', 'ñandú síxy\nxycdef\nx😀y', [1,1], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', '3ib<Esc>$:g/./put .<CR>u', 'bbbñandú sí\nabcdef\nx😀y', [2,1], 'normal'],
    ['a\n\nbc', 'I- <Esc>$:g/./put .<CR>', '- a\n\nb- - c', [2,4], 'normal'],
    ['xyz', 'Axy<Esc>G:put .<CR>', 'xxyyzxy', [0,2], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'iñ<Esc>e:norm j<CR>', 'ññandú sí\nabcdef\nx😀y', [1,5], 'normal'],
    ['xyz', 'cwzz<Esc>2lqa:put .<CR>q:g/./norm @a<CR>uu', 'zz', [0,1], 'normal'],
    ['xyz', 'Axy<Esc>wvlo".gpx', 'xyzxx', [0,4], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'Axy<Esc>eqa:put .<CR>q:2,3norm @a<CR>u', 'ñandú síxy\nabcdefxy\nx😀y', [1,1], 'normal'],
    ['xyz', 'iñ<Esc>lqa:put .<CR>q:g/./norm @a<CR>ux', 'ññyz', [0,1], 'normal'],
    ['a\n\nbc', 'Axy<Esc>k<C-v>j".P', 'xy\n\nbc', [0,1], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'cwzz<Esc>lV".gpd\'>', 'x😀y', [0,0], 'normal'],
    ['xyz', 'I- <Esc>:g/./put .<CR>x', '-- xyz', [0,2], 'normal'],
    ['a\n\nbc', 'I- <Esc>wqa:put .<CR>q:2,3norm @a<CR>u', '- a- \n\nbc', [1,0], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', '3ib<Esc>2lvl".Pgv<Esc>', 'bbbñbdú sí\nabcdef\nx😀y', [0,4], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'a😀<Esc>$:put! .<CR>u', 'ñ😀andú sí\nabcdef\nx😀y', [0,9], 'normal'],
    ['abc def\nghi jkl\nmn', 'cwzz<Esc>kviw".P`<', 'zz def\nghi jkl\nmn', [0,0], 'normal'],
    ['a\n\nbc', 'a😀<Esc>Gqa:put .<CR>q:2,3norm @a<CR>u', 'a😀\n\nb😀c', [1,0], 'normal'],
    ['xyz', '3ib<Esc>2lvk".px', 'bbbxz', [0,4], 'normal'],
    ['xyz', 'a😀<Esc>lqa:put .<CR>q:g/./norm @a<CR>uu<C-r>', 'x😀y😀z', [0,4], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'cwzz<Esc>$:norm j<CR>.', 'zz sí\nabcdezz\nx😀y', [1,6], 'normal'],
    ['xyz', '3ib<Esc>Gqa:put .<CR>q:2,3norm @a<CR>x', 'bbbxyz', [0,1], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', '3ib<Esc>l:put .<CR>u', 'bbbñandú sí\nabcdef\nx😀y', [0,4], 'normal'],
    ['xyz', 'I- <Esc>$v".gpgv<Esc>', '- xy- ', [0,3], 'normal'],
    ['a\n\nbc', 'iñ<Esc>j:put! .<CR>u', 'ña\n\nbc', [1,0], 'normal'],
    ['a\n\nbc', 'iñ<Esc>$<C-v>j".p', 'ñ\n\nbc', [0,0], 'normal'],
    ['abc def\nghi jkl\nmn', 'a😀<Esc><C-v>jl2".pu', 'a😀bc def\nghi jkl\nmn', [0,1], 'normal'],
    ['abc def\nghi jkl\nmn', '3ib<Esc>G:2put .<CR>.', 'bbbabc def\ngbbhi jkl\nmn', [1,2], 'normal'],
    ['abc def\nghi jkl\nmn', 'iñ<Esc>:g/./put .<CR>u<C-r>', 'ñabc def\nghi jkl\nmñññn', [2,1], 'normal'],
    ['xyz', 'Axy<Esc>l:%put .<CR>x', 'xyzxyx', [0,5], 'normal'],
    ['a\n\nbc', 'Axy<Esc>kV".gpu', 'axy\n\nbc', [0,0], 'normal'],
    ['xyz', 'cwzz<Esc>0qa:put .<CR>q:g/./norm @a<CR>ux', 'zzz', [0,1], 'normal'],
    ['a\n\nbc', 'iñ<Esc>kv".gp.', 'ñña\n\nbc', [0,1], 'normal'],
    ['ñandú sí\nabcdef\nx😀y', 'cwzz<Esc>Gvh".gpd\'>', 'zz sí\nabcdef', [1,0], 'normal'],
    ['abc def\nghi jkl\nmn', 'Axy<Esc>eqa:put .<CR>q:g/./norm @a<CR>uu', 'abc defxy\nghi jkl\nmn', [1,3], 'normal'],
    ['abc def\nghi jkl\nmn', 'I- <Esc>2lvj".p', '- a- jkl\nmn', [0,4], 'normal'],
  ])('`".p` sobre una selección y `:put .` como Vim: %j con %s', (text, keys, after, cursor, mode) => {
    const v = run(text, keys);
    expect([v.text, v.cursor, v.mode]).toEqual([after, cursor, mode]);
  });

  it('`<C-o>".p` deja escribiendo', () => {
    expect(run('uno', 'ixy<Esc>Aab<C-o>".p').mode).toBe('insert');
  });

  it('lo que no se puede hacer se dice', () => {
    expect(run('abc', '".p').message).toBe('Todavía no escribiste nada que poner');
    expect(run('abc', 'ixy<Esc>".x').message).toBe('El registro . solo se lee: ponlo con p');
    expect(run('abc', ':put .<CR>').message).toBe('Todavía no escribiste nada que poner');
    expect(run('abc', 'vl".p').message).toBe('Todavía no escribiste nada que poner');
    expect(run('abc', ':delm<CR>').message).toBe('Falta qué marcas borrar: :delm a');
    expect(run('abc', ':delm! a<CR>').message).toBe('Con ! no van marcas: :delm! las borra todas');
    expect(run('abc', ':delm z-a<CR>').message).toBe('Esas marcas no se entienden: z-a');
    expect(run('abc\ndef', ':2delm a<CR>').message).toBe(':delmarks no lleva rango');
  });

  it('`".p` con una cuenta enorme no se cuelga', () => {
    const v = run('abc', 'ixyz<Esc>9999".p');
    expect(v.text).toBe('xyzabc');
    expect(v.message).toBe('Lo último que escribiste es demasiado largo para repetirlo aquí');
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1) con cada caso. Además, 400 secuencias al azar con dos y tres registros
// seguidos dieron lo mismo que Vim, salvo las que ya se apartaban con un solo registro (#207).
describe('Dos registros seguidos (#207)', () => {
  it.each<[string, string, Pos]>([
    ['iZ<Esc>"a".p', 'ZZuno dos\ntres', [0, 1]],
    ['yiw"_"0p', 'uunono dos\ntres', [0, 3]],
    ['"x"ayiw"ap', 'uunono dos\ntres', [0, 3]],
    ['"ayiw"_"ayy"ap', 'uno dos\nuno dos\ntres', [1, 0]],
    ['yiw2"a3"0p', 'uunounounounounounono dos\ntres', [0, 18]],
    ['yiw2"a"03p', 'uunounounounounounono dos\ntres', [0, 18]],
    ['yiw"a2"03"0p', 'uunounounounounounono dos\ntres', [0, 18]],
    ['yiw2"a3"02p', 'uunounounounounounounounounounounounono dos\ntres', [0, 36]],
    ['"byy"a"bp', 'uno dos\nuno dos\ntres', [1, 0]],
    ['"ayiw"b"_dd"ap', 'tunores', [0, 3]],
    ['"a""yiw""p', 'uunono dos\ntres', [0, 3]],
    ['"ayiw"A"ayl"ap', 'uuno dos\ntres', [0, 1]],
    ['"ayiw"b"Ayl"ap', 'uunouno dos\ntres', [0, 4]],
    ['yiwwia<Esc>"_"ap', 'uno ados\ntres', [0, 4]],
    ['"ayiw"a"_dw"ap', 'dunoos\ntres', [0, 3]],
    ['ixy<Esc>"a"bdd"bp', 'tres\nxyuno dos', [1, 0]],
    ['yy"a"_2"0p', 'uno dos\nuno dos\nuno dos\ntres', [1, 0]],
    ['"a"<Esc>x', 'no dos\ntres', [0, 0]],
    ['"a"bx"bP', 'uno dos\ntres', [0, 0]],
    // Un registro que no existe corta toda la cadena, y la tecla siguiente es un comando nuevo.
    ['"a"!x', 'no dos\ntres', [0, 0]],
    // En visual, igual: manda el último registro.
    ['yiwv"a"0p', 'unono dos\ntres', [0, 2]],
    ['yiwv"_"bd"bp', 'nuo dos\ntres', [0, 1]],
    ['yiwv2"a3"0y"ap', 'uno dos\ntres', [0, 0]],
    ['yiwv2"a3"0p', 'unounounounounounono dos\ntres', [0, 17]],
    ['yiwv3"_2"0p', 'unounounounounounono dos\ntres', [0, 17]],
  ])('%s', (keys, after, cursor) => {
    const v = run('uno dos\ntres', keys);
    expect([v.text, v.cursor, v.mode]).toEqual([after, cursor, 'normal']);
  });

  it('el segundo registro a medias espera su letra', () => {
    expect(run('uno', '"a"').pendingKeys).toEqual(['"', 'a', '"']);
    expect(parseNormal(['"', 'a', '"', 'b', 'p'])).toMatchObject({ reg: 'b', count: null });
    expect(parseNormal(['2', '"', 'a', '3', '"', 'b', '4', 'p'])).toMatchObject({ reg: 'b', count: 24 });
  });

  it('las cuentas multiplicadas no pasan del tope', () => {
    expect(run('ab', 'yl9999"a9999"0p').text).toBe(run('ab', 'yl9999"0p').text);
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1) con cada caso. Además, 2000 secuencias al azar con una cuenta antes de `v`,
// `V` o `<C-v>`, después de operadores visuales de todo tipo, dieron lo mismo que Vim, salvo las que ya se apartaban sin
// la cuenta (#207).
describe('Una cuenta antes de v, V o <C-v> (#207)', () => {
  const T = 'abcdef\nghijkl\nmnopqr\nstuvwx\nyz1234';
  it.each<[string, string, string, Pos, string]>([
    [T, '3V', T, [2, 0], 'visual-line'],
    [T, '2v', T, [0, 1], 'visual'],
    [T, '3<C-v>', T, [0, 2], 'visual-block'],
    [T, '3Vd', 'stuvwx\nyz1234', [0, 0], 'normal'],
    [T, '2vd', 'cdef\nghijkl\nmnopqr\nstuvwx\nyz1234', [0, 0], 'normal'],
    [T, '3<C-v>jd', 'def\njkl\nmnopqr\nstuvwx\nyz1234', [0, 0], 'normal'],
    [T, '$3vd', 'abcdeghijkl\nmnopqr\nstuvwx\nyz1234', [0, 5], 'normal'],
    [T, '9v', T, [0, 6], 'visual'],
    [T, '10V', T, [4, 0], 'visual-line'],
    [T, 'G3Vd', 'abcdef\nghijkl\nmnopqr\nstuvwx', [3, 0], 'normal'],
    ['\nab', '3vd', 'ab', [0, 0], 'normal'],
    ['ab😀cd\nxy', '3vd', 'cd\nxy', [0, 0], 'normal'],
    [T, '1vd', 'bcdef\nghijkl\nmnopqr\nstuvwx\nyz1234', [0, 0], 'normal'],
    [T, 'vlld2v', 'def\nghijkl\nmnopqr\nstuvwx\nyz1234', [0, 3], 'visual'],
    [T, 'vjd2v', 'hijkl\nmnopqr\nstuvwx\nyz1234', [3, 0], 'visual'],
    [T, 'Vjd2V', 'mnopqr\nstuvwx\nyz1234', [2, 0], 'visual-line'],
    [T, 'vlly1v', T, [0, 2], 'visual'],
    [T, 'vjly2v', T, [3, 1], 'visual'],
    [T, 'vjlyj2v', T, [4, 1], 'visual'],
    [T, 'Vjd3v', 'mnopqr\nstuvwx\nyz1234', [2, 0], 'visual-line'],
    [T, 'Vjd3<C-v>', 'mnopqr\nstuvwx\nyz1234', [2, 0], 'visual-line'],
    [T, 'l<C-v>jld3v', 'adef\ngjkl\nmnopqr\nstuvwx\nyz1234', [4, 6], 'visual-block'],
    [T, 'l<C-v>jld2<C-v>', 'adef\ngjkl\nmnopqr\nstuvwx\nyz1234', [3, 4], 'visual-block'],
    [T, 'l<C-v>jld2V', 'adef\ngjkl\nmnopqr\nstuvwx\nyz1234', [3, 4], 'visual-block'],
    [T, 'v$d03v', 'ghijkl\nmnopqr\nstuvwx\nyz1234', [0, 6], 'visual'],
    [T, 'V$yj2V', T, [2, 6], 'visual-line'],
    [T, 'l<C-v>j$y2v', T, [3, 6], 'visual-block'],
    [T, 'vlJ2v', 'abcdef ghijkl\nmnopqr\nstuvwx\nyz1234', [0, 9], 'visual'],
    [T, 'vlrx2v', 'xxcdef\nghijkl\nmnopqr\nstuvwx\nyz1234', [0, 3], 'visual'],
    [T, 'vl:<CR>02v', T, [0, 3], 'visual'],
    [T, 'vl<Esc>2v', T, [0, 2], 'visual'],
    [T, 'vlp2v', 'cdef\nghijkl\nmnopqr\nstuvwx\nyz1234', [0, 3], 'visual'],
    [T, 'vlIx<Esc>2v', 'xabcdef\nghijkl\nmnopqr\nstuvwx\nyz1234', [1, 0], 'visual-line'],
    [T, 'vjlAx<Esc>2v', 'abcdef\nghxijkl\nmnopqr\nstuvwx\nyz1234', [4, 2], 'visual-line'],
    [T, 'l<C-v>jlIx<Esc>2v', 'axbcdef\ngxhijkl\nmnopqr\nstuvwx\nyz1234', [3, 4], 'visual-block'],
    [T, 'vjlg?2v', 'nopqrs\ntuijkl\nmnopqr\nstuvwx\nyz1234', [3, 1], 'visual'],
    [T, 'vl\'_y2v', T, [0, 3], 'visual'],
    [T, 'vly3v2v', T, [0, 5], 'normal'],
    [T, 'vlyV2v', T, [0, 0], 'visual'],
    [T, 'vlld.3v', '\nghijkl\nmnopqr\nstuvwx\nyz1234', [0, 0], 'visual'],
    [T, 'wl<C-v>jIx<Esc>j4vJ3V', 'abcdef\ngxhijkl\nmxnopqr stuvwx yz1234', [2, 21], 'visual-block'],
    ['a\tbc\nx', 'vly2v', 'a\tbc\nx', [0, 4], 'visual'],
    ['😀ab\nxy', 'vly2v', '😀ab\nxy', [0, 4], 'visual'],
    ['\t\tab\ncd', 'llvly02v', '\t\tab\ncd', [0, 1], 'visual'],
    ['xyz\n\tabcdefghijkl\nq\tr', 'vyj2v', 'xyz\n\tabcdefghijkl\nq\tr', [1, 0], 'visual'],
    ['xyz\n\tabcdefghijkl\nq\tr', 'vyjl02v', 'xyz\n\tabcdefghijkl\nq\tr', [1, 1], 'visual'],
    ['abcd\nefgh\nijkl\nñandú pez', 'l<C-v>jyll3v', 'abcd\nefgh\nijkl\nñandú pez', [3, 5], 'visual-block'],
    ['a\txbc\n😀ab\nxy\n\nñandú pez', '0vlAx<Esc>ll12<C-v>', 'a\txxbc\n😀ab\nxy\n\nñandú pez', [4, 3], 'visual-line'],
    ['😀b\nxy\nzzzzzzzz', 'l<C-v>jy3v', '😀b\nxy\nzzzzzzzz', [2, 4], 'visual-block'],
  ])('%j + %s', (text, keys, after, cursor, mode) => {
    const v = run(text, keys);
    expect([v.text, v.cursor, v.mode]).toEqual([after, cursor, mode]);
  });

  // De la revisión: `D`, `X`, `Y`, `C`, `S` y `R` por caracteres (y `S` y `R` en un bloque) cuentan como por líneas;
  // `D` y `C` en un bloque, hasta el final de cada línea; la columna deseada sale de donde cayó el cursor, y `.` no
  // cambia lo que toma la cuenta (`G.` borra otro tamaño, y `1V` sigue tomando el del primer `d`).
  it.each<[string, string, string, Pos, string]>([
    [T, 'lvljDgg2v', 'mnopqr\nstuvwx\nyz1234', [2, 0], 'visual-line'],
    [T, 'lvljXgg2V', 'mnopqr\nstuvwx\nyz1234', [2, 0], 'visual-line'],
    [T, 'lvljYgg2<C-v>', T, [3, 0], 'visual-line'],
    [T, 'lvljCzz<Esc>gg2v', 'zz\nmnopqr\nstuvwx\nyz1234', [3, 0], 'visual-line'],
    [T, 'lvljSzz<Esc>gg2v', 'zz\nmnopqr\nstuvwx\nyz1234', [3, 0], 'visual-line'],
    [T, 'lvljRzz<Esc>gg2v', 'zz\nmnopqr\nstuvwx\nyz1234', [3, 0], 'visual-line'],
    [T, 'l<C-v>ljDgg2v', 'a\ng\nmnopqr\nstuvwx\nyz1234', [3, 6], 'visual-block'],
    [T, 'l<C-v>ljCzz<Esc>gg2v', 'azz\ngzz\nmnopqr\nstuvwx\nyz1234', [3, 6], 'visual-block'],
    [T, 'l<C-v>ljSzz<Esc>gg2v', 'zz\nmnopqr\nstuvwx\nyz1234', [3, 0], 'visual-line'],
    [T, 'l<C-v>ljRzz<Esc>gg2v', 'zz\nmnopqr\nstuvwx\nyz1234', [3, 0], 'visual-line'],
    [T, 'l<C-v>ljJgg2v', 'abcdef ghijkl\nmnopqr\nstuvwx\nyz1234', [3, 3], 'visual-block'],
    ['a\tbc\n😀ab\nxy\n\nñandú pez', 'v$beD5<C-v>jd', '', [0, 0], 'normal'],
    ['ab\nabcdefgh', 'vly5vj', 'ab\nabcdefgh', [1, 2], 'visual'],
    ['a😀b\nabcdefgh', 'vly2vj', 'a😀b\nabcdefgh', [1, 4], 'visual'],
    ['xyz\n\tab\nabcdefghijk', 'vlyj2vj', 'xyz\n\tab\nabcdefghijk', [2, 0], 'visual'],
    ['abcdefgh\nabcdefgh\nab\nab\nabcdefgh', 'vjllllyjj1vj', 'abcdefgh\nabcdefgh\nab\nab\nabcdefgh', [4, 2], 'visual'],
    ['ab\nabcdefgh', 'vly5vjd', 'defgh', [0, 0], 'normal'],
    ['abcdefgh\nabcdefgh\nab\nab\nabcdefgh', 'vjllllyjj1vjd', 'abcdefgh\nabcdefgh\ndefgh', [2, 0], 'normal'],
    ['abcdef\nghijkl\nmnopqr\nstuvwx\nyz1234\nzzzzzz\nyyyyyy', 'VjjdG.gg1V', 'stuvwx\nyz1234\nzzzzzz', [2, 0], 'visual-line'],
    ['abcdef\nghijkl\nmnopqr\nstuvwx\nyz1234\nzzzzzz\nyyyyyy', 'vjjdG.gg1v', 'nopqr\nstuvwx\nyz1234\nzzzzzz\nyyyyy', [2, 0], 'visual'],
    ['abcdef\nghijkl\nmnopqr\nstuvwx\nyz1234\nzzzzzz\nyyyyyy', '<C-v>jjldG.gg1<C-v>', 'cdef\nijkl\nopqr\nstuvwx\nyz1234\nzzzzzz\nyyyy', [2, 1], 'visual-block'],
  ])('%j + %s, como en Vim', (text, keys, after, cursor, mode) => {
    const v = run(text, keys);
    expect([v.text, v.cursor, v.mode]).toEqual([after, cursor, mode]);
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1) con cada caso, salvo los mensajes, que son del editor.
describe('Registros que solo se leen al borrar y cambiar, y un `p` que no pega (#207)', () => {
  const T = 'uno dos tres\ncuatro cinco\nseis';
  const I = '  uno dos\n  tres';
  it.each<[string, string, string, string, Pos]>([
    [T, '":cwXX<Esc>', 'XXuno dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [T, '"/cwXX<Esc>', 'XXuno dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [T, '".cwXX<Esc>', 'XXuno dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [T, '"%cwXX<Esc>', 'XXuno dos tres\ncuatro cinco\nseis', 'normal', [0, 1]],
    [T, '/dos<CR>":cbZ<Esc>', 'Zuno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '/dos<CR>":cjZ<Esc>', 'uno Zdos tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [T, '/dos<CR>":3cwZ<Esc>', 'uno Zdos tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [T, '/dos<CR>":cc7<Esc>', '7uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '/dos<CR>":S7<Esc>', '7uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '$":C9<Esc>', 'uno dos tre9s\ncuatro cinco\nseis', 'normal', [0, 11]],
    [T, '$":s9<Esc>', 'uno dos tre9s\ncuatro cinco\nseis', 'normal', [0, 11]],
    [T, 'o<Esc>":cw9<Esc>', 'uno dos tres\n9\ncuatro cinco\nseis', 'normal', [1, 0]],
    [T, 'o<Esc>":C9<Esc>', 'uno dos tres\n9\ncuatro cinco\nseis', 'normal', [1, 0]],
    [T, 'o<Esc>":s9<Esc>', 'uno dos tres\n9\ncuatro cinco\nseis', 'normal', [1, 0]],
    [T, '"_":cwQ<Esc>', 'Quno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '"a":cwQ<Esc>', 'Quno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, ':s/o/O/<CR>":cwYY<Esc>u', 'unO dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '/dos<CR>":db', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '/dos<CR>":X', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [T, '/dos<CR>":dd', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '/dos<CR>":dj', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [T, '/dos<CR>":yb', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '/dos<CR>":yy', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [T, '/dos<CR>":Y', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 4]],
    [T, '$":X', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 10]],
    [T, '"%dw', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '"%x', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '"%dd', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '"%D', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, ':s/o/O/<CR>"%dwu', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'iHOLA<Esc>":dw.', 'HOLAuno dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [T, 'x":dw.', 'no dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, '/dos<CR>":cwZ<Esc>w.', 'uno Zdos tres\ncuatro cinco\nseis', 'insert', [0, 9]],
    [T, '/dos<CR>":cwZ<Esc>w.<Esc>', 'uno Zdos tres\ncuatro cinco\nseis', 'normal', [0, 8]],
    [T, 'qa":cwXX<Esc>Wq@a', 'XXuno dos tres\ncuatro cinco\nseis', 'insert', [0, 6]],
    [T, ':norm ":cwZ<CR>.', 'uno dos tres\ncuatro cinco\nseis', 'insert', [0, 0]],
    [T, 'dddd"ap.', 'seis', 'normal', [0, 0]],
    [T, 'dddd"ap..', 'seis', 'normal', [0, 0]],
    [T, 'dd"zp.', 'cuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'dd"Ap.', 'cuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'dd"ap2.', 'cuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'dd"ap"ayy.', 'cuatro cinco\ncuatro cinco\nseis', 'normal', [1, 0]],
    [T, 'x"apu', 'no dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"ap.uu', 'no dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"Apu', 'no dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"agPu', 'no dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x":pu', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x":p.', 'no dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"%pu', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"%p.', 'no dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'dd"%P.', 'cuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'xj"apkU', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'gP"1JU', 'uno dos tres cuatro cinco\nseis', 'normal', [0, 12]],
    [T, 'yiw"%p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'yiw"#p', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'yiw"#P', 'uno dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"#dw$p', 'dos tresno \ncuatro cinco\nseis', 'normal', [0, 10]],
    [T, 'x"#dw"#p', 'dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"#dw"1p', 'dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [T, 'x"#yw"0p', 'nno o dos tres\ncuatro cinco\nseis', 'normal', [0, 3]],
    [T, '"#dd', 'cuatro cinco\nseis', 'normal', [0, 0]],
    [T, '"#x.', 'o dos tres\ncuatro cinco\nseis', 'normal', [0, 0]],
    [I, 'w":cc9<Esc>', '  9uno dos\n  tres', 'normal', [0, 2]],
    [I, 'w":dd', '  uno dos\n  tres', 'normal', [0, 2]],
    [I, 'w":S9<Esc>', '  9uno dos\n  tres', 'normal', [0, 2]],
  ])('%s con %s', (text, keys, after, mode, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, cursor]);
  });

  // De la revisión: un `c` que no escribe nada no deja paso de deshacer, un rango vacío sí, y `"_p` también es lo que
  // repite `.`.
  it.each<[string, string, string, string, Pos]>([
    ['foo bar', 'x":cw<Esc>u', 'foo bar', 'normal', [0, 0]],
    ['foo bar', 'x":C<Esc>u', 'foo bar', 'normal', [0, 0]],
    ['foo bar', 'x":s<Esc>u', 'foo bar', 'normal', [0, 0]],
    ['foo bar', 'x":cl<Esc>u', 'foo bar', 'normal', [0, 0]],
    ['foo bar', 'x":ch<Esc>u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'ix<Esc>":cw<Esc>u', 'foo bar', 'normal', [0, 0]],
    ['foo bar', 'x":clZ<Esc>.<Esc>u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x:normal ":cwZ<CR>u', 'foo bar', 'normal', [0, 0]],
    ['foo bar', 'x:normal "%S<CR>u', 'foo bar', 'normal', [0, 0]],
    ['foo bar', 'x":Xu', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x"%Xu', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":dhu', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":d0u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":d^u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":X.u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":c0<Esc>u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":c0Z<Esc>u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":cwZ<Esc>u', 'oo bar', 'normal', [0, 0]],
    ['foo bar', 'x":cwZ<Esc>uu', 'foo bar', 'normal', [0, 0]],
    ['uno dos\ntres', 'x":S<Esc>u', 'uno dos\ntres', 'normal', [0, 0]],
    ['uno dos\ntres', 'x":cc<Esc>u', 'uno dos\ntres', 'normal', [0, 0]],
    ['uno dos\ntres', 'x":ciw<Esc>u', 'uno dos\ntres', 'normal', [0, 0]],
    ['foo\n\nbar', 'xj":xu', 'oo\n\nbar', 'normal', [1, 0]],
    ['foo\n\nbar', 'xj":dlu', 'oo\n\nbar', 'normal', [1, 0]],
    ['foo\n\nbar', 'xj":x.u', 'oo\n\nbar', 'normal', [1, 0]],
    ['uno dos\ntres\ncuatro', 'x"_p.', 'no dos\ntres\ncuatro', 'normal', [0, 0]],
    ['uno dos\ntres\ncuatro', 'x"_pu', 'no dos\ntres\ncuatro', 'normal', [0, 0]],
    ['uno dos\ntres\ncuatro', 'ihey<Esc>"_P.', 'heyuno dos\ntres\ncuatro', 'normal', [0, 2]],
    ['uno dos\ntres\ncuatro', 'x"_gp.', 'no dos\ntres\ncuatro', 'normal', [0, 0]],
    ['uno dos\ntres\ncuatro', 'x"_Pu.', 'no dos\ntres\ncuatro', 'normal', [0, 0]],
    ['uno dos\ntres\ncuatro', 'yy"_pU', 'uno dos\ntres\ncuatro', 'normal', [0, 0]],
    ['uno dos\ntres\ncuatro', 'x"_3p.u', 'no dos\ntres\ncuatro', 'normal', [0, 0]],
  ])('deshacer y repetir: %j con %s', (text, keys, after, mode, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, cursor]);
  });

  it('`c` en un registro que solo se lee avisa, pero escribe', () => {
    const v = run('uno dos', '":cw');
    expect(v.message).toBe('El registro : solo se lee: ponlo con p');
    expect(v.mode).toBe('insert');
    expect(run('uno dos', '"%cwZ<Esc>').text).toBe('Zuno dos');
  });

  it('`%` y `#` son registros: `"%p` no pega nada y `"#dw` guarda en `"0`', () => {
    expect(parseNormal(['"', '%', 'p'])).toMatchObject({ reg: '%', action: 'p' });
    expect(parseNormal(['"', '#', 'd', 'w'])).toMatchObject({ reg: '#', op: 'd' });
    expect(run('uno dos', 'yiw"%p').message).toBe('El registro % está vacío');
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1) con cada caso.
describe('Un registro antes de `.` y `".p` sin nada escrito (#207)', () => {
  const T = 'uno dos tres cuatro cinco seis';
  const W = 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece';
  const L = 'uno\ndos\ntres\ncuatro\ncinco';
  const L7 = 'uno\ndos\ntres\ncuatro\ncinco\nseis\nsiete';
  const F = 'foo bar baz qux';
  it.each<[string, string, string, string, Pos]>([
    [T, 'x".p.', 'no dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x".pu', 'uno dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x".P.', 'no dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x".gp.', 'no dos tres cuatro cinco seis', 'normal', [0, 2]],
    [T, 'x"._p.', 'nuuo dos tres cuatro cinco seis', 'normal', [0, 2]],
    [T, 'x".3p.u', 'uno dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x".pix<Esc>.', 'xxno dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x".p.ix<Esc>u.', 'xno dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x".p2.', 'no dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x".pqaw.q@a', 'no dos tres cuatro cinco seis', 'normal', [0, 7]],
    [T, 'dw"a.', 'tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'dw"a."ap', 'tdos res cuatro cinco seis', 'normal', [0, 4]],
    [T, 'dw"a.."ap', 'ctres uatro cinco seis', 'normal', [0, 5]],
    [T, '"bdw"a."ap', 'tres cuatro cinco seis', 'normal', [0, 0]],
    [T, '"bdw"a."bp', 'tdos res cuatro cinco seis', 'normal', [0, 4]],
    [T, 'dw"_.p', 'tuno res cuatro cinco seis', 'normal', [0, 4]],
    [T, 'viwd"a."ap', 's do tres cuatro cinco seis', 'normal', [0, 3]],
    [T, 'viwd"a.."ap', 'rs tes cuatro cinco seis', 'normal', [0, 3]],
    [T, 'dw":.', 'dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x"a.u', 'no dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'dw"a3.', '', 'normal', [0, 0]],
    [T, 'ix<Esc>"a.', 'xxuno dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'yiwP"a."ap', 'unouno dos tres cuatro cinco seis', 'normal', [0, 2]],
    [T, 'yiwP"_.', 'unouno dos tres cuatro cinco seis', 'normal', [0, 2]],
    [T, '"ayiw"bywP"a.', 'unouno uno dos tres cuatro cinco seis', 'normal', [0, 5]],
    [T, 'cwX<Esc>w"a."ap', 'X Xdos tres cuatro cinco seis', 'normal', [0, 5]],
    [T, 'dw"1."1p', 'tdos res cuatro cinco seis', 'normal', [0, 4]],
    [T, 'dw"1.."1p', 'cdos uatro cinco seis', 'normal', [0, 4]],
    [L, 'dd"a."ap', 'tres\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'dd"2."2p', 'tres\nuno\ncuatro\ncinco', 'normal', [1, 0]],
    [L, 'Vd"a."ap', 'tres\ndos\ncuatro\ncinco', 'normal', [1, 0]],
    [L, '<C-v>jd"a."ap', 'on\nso\ntres\ncuatro\ncinco', 'normal', [0, 1]],
    [T, '"ap"b.', 'uno dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x"a."%.', ' dos tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'x"a2"b."bp', 'ono ds tres cuatro cinco seis', 'normal', [0, 4]],
    [T, 'qqdwq"a@q"ap', 'tres cuatro cinco seis', 'normal', [0, 0]],
    [T, 'dw:norm "a.<CR>"ap', 'tdos res cuatro cinco seis', 'normal', [0, 4]],
    [T, 'dwi<C-o>"a.<Esc>"ap', 'tdos res cuatro cinco seis', 'normal', [0, 4]],
    [W, 'dw3"a.', 'once doce trece', 'normal', [0, 0]],
    [W, 'dw"a3."ap', 'odos tres cuatro cinco seis siete ocho nueve diez nce doce trece', 'normal', [0, 49]],
    [W, '"bdw"a2.', 'seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, '"bdw"a2."ap', 'seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'dw"a2..', 'diez once doce trece', 'normal', [0, 0]],
    [W, 'ix<Esc>"a3.', 'xxxxxxxxxxuno dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 8]],
    [W, 'x"_2.', 'os tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'x2"a2.', 'ro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'viwd"a3."ap', 's do tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 3]],
    [W, 'v"bd"a."ap', 'o dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'v"bd"a."bp', 'on dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 1]],
    [W, 'vly"a."ap', 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'vlcZ<Esc>w"a."ap', 'Zo Zdos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 5]],
    [L7, 'Vd"a2."ap', 'tres\ndos\ncuatro\ncinco\nseis\nsiete', 'normal', [1, 0]],
    [L7, 'dd"a2."ap', 'seis\ndos\ntres\ncuatro\ncinco\nsiete', 'normal', [1, 0]],
    [L7, '<C-v>jd"a.."ap', 'o\ns\ntres\ncuatro\ncinco\nseis\nsiete', 'normal', [0, 0]],
    [W, 'dwu"a."ap', 'duno os tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 4]],
    [W, '"a."ap', 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, '"ayiw"bywP"a..', 'unoununoo uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 7]],
    [W, '"ayiw"bywp"a3.', 'uuno unounounounounounounounounono dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 31]],
    [W, 'x".p"a.', 'no dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'iab<Esc>x".2p.u', 'auababno dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 6]],
    [W, 'x".p:norm .<CR>', 'no dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'dwA<C-o>"a.<Esc>"ap', 'dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 63]],
    [W, 'dw"a3.u', 'dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'dw"a3.uu', 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 'normal', [0, 0]],
    [W, 'x"a9999.', '', 'normal', [0, 0]],
    [W, 'x"a200.', '', 'normal', [0, 0]],
    [F, 'Xvly"0.', 'foo bar baz qux', 'normal', [0, 0]],
    [F, 'vlyXvly"0.', 'foo bar baz qux', 'normal', [0, 0]],
    [F, 'xvly"0.', 'o bar baz qux', 'normal', [0, 0]],
    [F, 'xvly"a.', 'o bar baz qux', 'normal', [0, 0]],
    [F, 'xvly"a."ap', 'oo bar baz qux', 'normal', [0, 1]],
    [F, 'x".gpu', 'foo bar baz qux', 'normal', [0, 0]],
    [F, 'x".3gP.', 'oo bar baz qux', 'normal', [0, 2]],
    [F, '$x".gp.', 'foo bar baz qu', 'normal', [0, 13]],
    [F, 'qqx".gpxq', 'o bar baz qux', 'normal', [0, 1]],
    [F, 'x:norm ".gpx<CR>', 'oo bar baz qux', 'normal', [0, 1]],
    [T, 'viw"1d.."2P', ' dores cuatro cinco seis', 'normal', [0, 2]],
    [T, 'viwd"1.."2P', 's tres cuatro cinco seis', 'normal', [0, 2]],
    [T, 'viwd"1.."1P', ' dores cuatro cinco seis', 'normal', [0, 2]],
    [L, 'Vd"1.."2P', 'dos\ncuatro\ncinco', 'normal', [0, 0]],
    [L, 'V"1d."2p', 'tres\nuno\ncuatro\ncinco', 'normal', [1, 0]],
    [L, '<C-v>j"1d.."2P', 'n\no\ntres\ncuatro\ncinco', 'normal', [0, 0]],
    [T, 'viw"8d.."9P', 's tres cuatro cinco seis', 'normal', [0, 2]],
  ])('%j + %s, como en Vim', (text, keys, after, mode, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, cursor]);
  });
});

describe('un cambio visual en un registro que solo se lee, como en Vim 9.1 (#207)', () => {
  // `":`, `"%`, `".` y `"/` solo se leen: el borrado falla sin tocar el texto, pero `c` igual entra a insertar donde
  // empieza la selección (por líneas, al principio de la primera; en un bloque, en su columna, y Esc copia lo escrito).
  // Un `d` visual que pita igual queda como lo que repite `.`. Lo esperado sale de `loop.py vim`.
  const A = 'foo bar baz';
  const B = '  foo bar\n  baz qux\nend';
  const C = 'foo bar baz qux';
  const D = 'one two\nthree four five\nsix';
  const E = '  foo bar\n  baz qux';
  it.each<[string, string, string, string, Pos]>([
    [A, 'viw":cX<Esc>l', 'Xfoo bar baz', 'normal', [0, 1]],
    [A, 'viw"%cX<Esc>l', 'Xfoo bar baz', 'normal', [0, 1]],
    [A, 'viw".cX<Esc>l', 'Xfoo bar baz', 'normal', [0, 1]],
    [A, 'viw"/cX<Esc>l', 'Xfoo bar baz', 'normal', [0, 1]],
    [A, 'viw":c', 'foo bar baz', 'insert', [0, 0]],
    [A, 'wviw":cXY<Esc>l', 'foo XYbar baz', 'normal', [0, 6]],
    [A, 'wvh":cX<Esc>l', 'fooX bar baz', 'normal', [0, 4]],
    [A, 'wviwo":cX<Esc>l', 'foo Xbar baz', 'normal', [0, 5]],
    [A, 'wvj":cX<Esc>l', 'foo Xbar baz', 'normal', [0, 5]],
    [A, 'wviw":sX<Esc>l', 'foo Xbar baz', 'normal', [0, 5]],
    [A, 'wviw2":cX<Esc>l', 'foo Xbar baz', 'normal', [0, 5]],
    [A, 'wviw":c<Esc>u', 'foo bar baz', 'normal', [0, 3]],
    [A, 'wviw":cX<Esc>u', 'foo bar baz', 'normal', [0, 4]],
    [A, 'wviw":cX<Esc>uu', 'foo bar baz', 'normal', [0, 4]],
    [A, 'wviw":cX<Esc>u<C-r>', 'foo Xbar baz', 'normal', [0, 4]],
    [A, 'wviw":cX<Esc>gvd', 'foo r baz', 'normal', [0, 4]],
    [A, 'wviw":cX<Esc>w.l', 'foo Xbar lbaz', 'insert', [0, 10]],
    [A, 'wviw":cX<Esc>w.Y<Esc>', 'foo Xbar Ybaz', 'normal', [0, 9]],
    [A, 'wviw":cX<Esc>".p', 'foo XXbar baz', 'normal', [0, 5]],
    [A, 'wviw":cX<Esc>`[', 'foo Xbar baz', 'normal', [0, 4]],
    [A, 'wviw":cX<Esc>`]', 'foo Xbar baz', 'normal', [0, 5]],
    [A, 'wviw":cX<Esc>gi', 'foo Xbar baz', 'insert', [0, 5]],
    [B, 'wVj":cX<Esc>l', 'X  foo bar\n  baz qux\nend', 'normal', [0, 1]],
    [B, 'wviw":CX<Esc>l', 'X  foo bar\n  baz qux\nend', 'normal', [0, 1]],
    [B, 'wviw":SX<Esc>l', 'X  foo bar\n  baz qux\nend', 'normal', [0, 1]],
    [B, 'wviw":RX<Esc>l', 'X  foo bar\n  baz qux\nend', 'normal', [0, 1]],
    [B, 'wVj":c<Esc>w.w', '  wfoo bar\n  baz qux\nend', 'insert', [0, 3]],
    [B, 'wviw":SXY<Esc>w.k', 'XY  kfoo bar\n  baz qux\nend', 'insert', [0, 5]],
    [B, 'Vj":cX<Esc>j.Z<Esc>', 'X  foo bar\nZ  baz qux\nend', 'normal', [1, 0]],
    [B, 'w<C-v>j":cX<Esc>l', '  Xfoo bar\n  Xbaz qux\nend', 'normal', [0, 3]],
    [B, 'w<C-v>jl":sX<Esc>l', '  Xfoo bar\n  Xbaz qux\nend', 'normal', [0, 3]],
    [B, 'w<C-v>j$":cX<Esc>l', '  Xfoo bar\n  Xbaz qux\nend', 'normal', [0, 3]],
    [B, 'w<C-v>j":CX<Esc>l', '  Xfoo bar\n  Xbaz qux\nend', 'normal', [0, 3]],
    [B, 'w<C-v>j":SX<Esc>l', 'X  foo bar\n  baz qux\nend', 'normal', [0, 1]],
    [B, 'w<C-v>j":RX<Esc>l', 'X  foo bar\n  baz qux\nend', 'normal', [0, 1]],
    [B, 'w<C-v>j":cX<Esc>u', '  foo bar\n  Xbaz qux\nend', 'normal', [0, 2]],
    [B, 'w<C-v>j":cX<Esc>uu', '  foo bar\n  Xbaz qux\nend', 'normal', [0, 2]],
    [B, 'w<C-v>j":cX<Esc>u<C-r>', '  Xfoo bar\n  Xbaz qux\nend', 'normal', [0, 2]],
    [B, 'w<C-v>j":c<Esc>u', '  foo bar\n  baz qux\nend', 'normal', [0, 1]],
    [B, 'w<C-v>j":cX<Esc>gvd', '  foo bar\n  baz qux\nend', 'normal', [0, 2]],
    [B, 'w<C-v>j":cX<Left>Y<Esc>', '  YXfoo bar\n  YXbaz qux\nend', 'normal', [0, 2]],
    [B, 'w<C-v>j":cXY<Esc>j0.Z<Esc>', '  XYfoo bar\nZ  XYbaz qux\nZend', 'normal', [1, 0]],
    [B, 'w<C-v>j":cX<Esc>w.l', '  Xfoo lbar\n  Xbaz qux\nend', 'insert', [0, 8]],
    [C, 'xviw":dw.', 'oo bar baz qux', 'normal', [0, 3]],
    [C, 'xviw":xw.', 'oo bar baz qux', 'normal', [0, 3]],
    [C, 'xviw":Dw.', 'oo bar baz qux', 'normal', [0, 3]],
    [C, 'xV":dw.', 'oo bar baz qux', 'normal', [0, 3]],
    [C, 'x<C-v>l":dw.', 'oo bar baz qux', 'normal', [0, 3]],
    [C, 'x<C-v>l":Dw.', 'oo bar baz qux', 'normal', [0, 3]],
    [C, 'xviw":dw.u', 'foo bar baz qux', 'normal', [0, 0]],
    [C, 'xviw"%dw.', 'oo bar baz qux', 'normal', [0, 3]],
    [C, 'xviw":yw.', 'oo ar baz qux', 'normal', [0, 3]],
    // Por líneas con el cursor arriba del ancla, entra donde está el cursor; `gv` tras un `C` de bloque, hasta el final.
    [E, 'jllVk":cX<Esc>', '  Xfoo bar\n  baz qux', 'normal', [0, 2]],
    [E, 'jllvk":SX<Esc>', '  Xfoo bar\n  baz qux', 'normal', [0, 2]],
    [E, 'jllvk":CX<Esc>', '  Xfoo bar\n  baz qux', 'normal', [0, 2]],
    [E, 'jllvk":RX<Esc>', '  Xfoo bar\n  baz qux', 'normal', [0, 2]],
    [E, 'jlll<C-v>k":SX<Esc>', '  fXoo bar\n  baz qux', 'normal', [0, 3]],
    [E, 'll<C-v>jo":RX<Esc>jjll.K<Esc>', '  Xfoo bar\n  baKz qux', 'normal', [1, 4]],
    [E, 'jllVk":cX<Esc>u', '  foo bar\n  baz qux', 'normal', [0, 2]],
    [E, 'llVj":cX<Esc>', 'X  foo bar\n  baz qux', 'normal', [0, 0]],
    [E, 'llvj":SX<Esc>', 'X  foo bar\n  baz qux', 'normal', [0, 0]],
    [E, 'jllVk":cX<Esc>j.Z<Esc>', '  Xfoo bar\n  Zbaz qux', 'normal', [1, 2]],
    [D, 'wj<C-v>jl"%CX<Esc>gvd', 'one two\nthr\nsix', 'normal', [1, 2]],
    [D, 'wj<C-v>jl"aCX<Esc>gvd', 'one two\nthr\nsix', 'normal', [1, 2]],
    [D, 'wj<C-v>j$"%cX<Esc>gvd', 'one two\nthr\nsix', 'normal', [1, 2]],
    [D, 'wj<C-v>jl"%CX<Esc>w.Z<Esc>', 'one two\nthrXee Zfour five\nsixX', 'normal', [1, 7]],
  ])('%j + %s', (text, keys, after, mode, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, cursor]);
  });
});

describe('el buffer vacío de Vim (`ML_EMPTY`), como en Vim 9.1 (#207)', () => {
  // Cuando se borran todas las líneas, la línea vacía que queda no es de nadie: `op_delete` sale antes de todo, así que
  // `x`, `dd`, `D`, `c`, `vd`, `<C-v>d` o `:d` no tocan registros ni dejan paso de deshacer (el `u` siguiente deshace el
  // borrado de antes), y `.` los repite igual. Lo que no cambia el texto (`i<Esc>`, `>>`, `guu`, `J`) lo deja así;
  // escribir lo apaga, y deshacer o rehacer devuelven el estado de cada paso (`UH_EMPTYBUF`). Pegar en un buffer de una
  // sola línea vacía la guarda para `U` (`u_save(0, 2)` de `do_put`). Lo esperado sale de `loop.py vim`.
  it.each<[string, string, string, string, Pos]>([
    ['hola', 'ddxu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddXu', 'hola', 'normal', [0, 0]],
    ['hola', 'dd2xu', 'hola', 'normal', [0, 0]],
    ['hola', 'dddlu', 'hola', 'normal', [0, 0]],
    ['hola', 'dddhu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddd0u', 'hola', 'normal', [0, 0]],
    ['hola', 'ddd$u', 'hola', 'normal', [0, 0]],
    ['hola', 'dddwu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddDu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddx.u', 'hola', 'normal', [0, 0]],
    ['hola', 'ddd0.u', 'hola', 'normal', [0, 0]],
    ['hola', 'dd.u', 'hola', 'normal', [0, 0]],
    ['hola', 'dd"add"ap', '', 'normal', [0, 0]],
    ['hola', 'ddvyddp', '', 'normal', [0, 0]],
    ['hola', 'ddvdu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddVdu', 'hola', 'normal', [0, 0]],
    ['hola', 'dd<C-v>du', 'hola', 'normal', [0, 0]],
    ['hola', 'dd:d<CR>u', 'hola', 'normal', [0, 0]],
    ['hola', 'dd:d<CR>p', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddcwZ<Esc>"1p', 'Z\nhola', 'normal', [1, 0]],
    ['hola', 'ddccZ<Esc>p', 'Z\nhola', 'normal', [1, 0]],
    ['hola', 'ddSZ<Esc>p', 'Z\nhola', 'normal', [1, 0]],
    ['hola', 'ddCZ<Esc>p', 'Z\nhola', 'normal', [1, 0]],
    ['hola', 'ddsZ<Esc>p', 'Z\nhola', 'normal', [1, 0]],
    ['hola', 'ddvcZ<Esc>p', 'Z\nhola', 'normal', [1, 0]],
    ['hola', 'ddVcZ<Esc>p', 'Z\nhola', 'normal', [1, 0]],
    ['hola', 'ddDp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddcwZ<Esc>u', '', 'normal', [0, 0]],
    ['hola', 'ddcwZ<Esc>uu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddcwZ<Esc>uddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddiab<Esc>uddu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddiab<Esc>u<C-r>uddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddu<C-r>ddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddpuddu', 'hola', 'normal', [0, 0]],
    ['hola', 'ddo<Esc>uddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddi<Esc>ddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddcw<Esc>ddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'dd>>ddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddguuddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddJddp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddix<BS><Esc>ddp', '\n', 'normal', [1, 0]],
    ['hola', 'xxxxddu', '', 'normal', [0, 0]],
    ['hola\nx', 'ddddddu', 'x', 'normal', [0, 0]],
    ['hola\nx', 'dddduu<C-r><C-r>ddu', 'x', 'normal', [0, 0]],
    ['ab cd', '"_dd<C-v>ddwu', 'ab cd', 'normal', [0, 0]],
    ['x', 'Vd<C-v>d""p', '\nx', 'normal', [1, 0]],
    // `vp` con un registro por líneas parte la línea, pero en el buffer vacío la mitad de abajo no queda.
    ['hola', 'ddvp', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddvP', '\nhola', 'normal', [1, 0]],
    ['hola', 'ddvgp', '\nhola', 'normal', [1, 3]],
    ['hola', 'ddvgP', '\nhola', 'normal', [1, 3]],
    ['hola', 'ddv2gp', '\nhola\nhola', 'normal', [2, 3]],
    ['hola', 'ddvpu', '', 'normal', [0, 0]],
    ['hola', 'ddvpu<C-r>', '\nhola', 'normal', [0, 0]],
    ['hola', 'yyxxxxv"0p', '\nhola\n', 'normal', [1, 0]],
    // `:g/…/d` que borra todas las líneas también lo deja vacío, y en el buffer vacío no borra nada.
    ['hola\nx', ':g/./d<CR>ddu', 'hola\nx', 'normal', [0, 0]],
    ['hola\nx', ':g/./d<CR>Vdu', 'hola\nx', 'normal', [0, 0]],
    ['hola\nx', ':g/./d<CR>dd.u', 'hola\nx', 'normal', [0, 0]],
    ['hola\nx', ':g/./d<CR>u<C-r>ddu', 'hola\nx', 'normal', [0, 0]],
    ['ab cd\nef gh\nij', ':v/zzz/d<CR>ddu', 'ab cd\nef gh\nij', 'normal', [0, 0]],
    ['hola', 'dd:g/^/d<CR>p', '\nhola', 'normal', [1, 0]],
    ['hola', 'dd:g/^/d<CR>u', 'hola', 'normal', [0, 0]],
    // Un `dd` sobre una línea en blanco que no es el buffer vacío borra la línea y `U` la olvida, como en Vim.
    ['hola', 'cc<Esc>dd:s/^/Z/<CR>U', 'Z', 'normal', [0, 0]],
    ['hola', 'cc<Esc>dd:s/^/Z/<CR>Uu', '', 'normal', [0, 0]],
    // Pegar en una sola línea vacía la guarda para `U`, aunque no sea el buffer vacío (`BUFEMPTY()`).
    ['ab', 'yyddpU', '\nab', 'normal', [0, 0]],
    ['ab', 'yyddPU', '\n', 'normal', [0, 0]],
    ['ab', 'yyddPUU', 'ab\n', 'normal', [0, 0]],
    ['ab', 'yydd2pU', '\nab\nab', 'normal', [0, 0]],
    ['ab', 'yyddPxU', '\n', 'normal', [0, 0]],
    ['ab', 'ylVpU', '', 'normal', [0, 0]],
    ['ab', 'yyVpU', '', 'normal', [0, 0]],
    ['ab\ncd', 'yjddddPxU', '\n', 'normal', [0, 0]],
  ])('%j + %s', (text, keys, after, mode, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, cursor]);
  });

  it('el borrado en el buffer vacío no toca ningún registro', () => {
    const v = run('hola', 'dd"axdd');
    expect(v.registers['a']).toBeUndefined();
    expect(v.registers['"']).toEqual({ text: 'hola', linewise: true });
    expect(v.registers['2']).toBeUndefined();
  });
});

describe('`<C-a>` y `<C-x>` sin número dejan un paso de deshacer, comparados con Vim 9.1 (#207)', () => {
  // En normal, `op_addsub` llama a `u_save_cursor` y `prep_redo_cmd` antes de buscar el número: sin uno no cambia
  // nada, pero el `u` siguiente deshace ese paso vacío (y no lo de antes), y `.` lo repite. Lo esperado sale de
  // `loop.py vim`.
  it.each<[string, string, string, Pos]>([
    ['ab\n\ncd', 'xj<C-a>u', 'b\n\ncd', [1, 0]],
    ['ab\n\ncd', 'xj<C-a>uu', 'ab\n\ncd', [0, 0]],
    ['ab\n\ncd', 'xj<C-a>u<C-r>', 'b\n\ncd', [1, 0]],
    ['ab\n\ncd', 'xjj<C-a>u', 'b\n\ncd', [2, 0]],
    ['ab\n\ncd', 'xj<C-x>u', 'b\n\ncd', [1, 0]],
    ['ab\n\ncd', 'xj5<C-a>u', 'b\n\ncd', [1, 0]],
    ['ab\n\ncdef', 'xjjll<C-a>u', 'b\n\ncdef', [2, 2]],
    ['ab\n\ncdef', 'xjjll<C-a>u<C-r>u', 'b\n\ncdef', [2, 2]],
    ['ab\nzz', 'xj<C-a><C-a>uu', 'b\nzz', [1, 0]],
    ['ab\nzz', 'xjqq<C-a>q@qu', 'b\nzz', [1, 0]],
    ['ab\nzz', 'xj<C-a>ix<Esc>uu', 'b\nzz', [1, 0]],
    ['ab\nzz', 'xji<C-o><C-a><Esc>u', 'b\nzz', [1, 0]],
    // `.` repite el `3<C-a>` que no encontró número, no el `<C-a>` de antes.
    ['1\nab', '<C-a>j3<C-a>k.', '5\nab', [0, 0]],
    // En el buffer vacío también: `u` deshace el paso vacío y el buffer sigue vacío.
    ['a\nb', 'dd<C-a>u', 'b', [0, 0]],
    ['a', 'dd<C-a>u', '', [0, 0]],
    // En visual, igual (el motor ya lo hacía).
    ['ab\nzz', 'xjv<C-a>u', 'b\nzz', [1, 0]],
    ['ab\nzz', 'xjvg<C-a>u', 'b\nzz', [1, 0]],
    // Con número, como siempre.
    ['ab\nz9', 'xj<C-a>u', 'b\nz9', [1, 0]],
  ])('%j + %s', (text, keys, after, cursor) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', cursor]);
  });
});

describe('`<C-a>` y `<C-x>` con hexadecimales, binarios y octales, comparados con Vim 9.1 (#207)', () => {
  // Como `do_addsub` con el `nrformats` de Vim sin configurar (`bin,octal,hex`): `0x1f` y `0b101` se leen en su base
  // aunque el cursor esté en medio, `007` es octal, los ceros de adelante se conservan y las cuentas son de 64 bits
  // sin signo. Lo esperado sale de `loop.py vim` (`vim -Nu NONE`).
  it.each<[string, string, Pos, string, Pos]>([
    ["x 0x1f y", "<C-a>", [0, 0], "x 0x20 y", [0, 5]],
    ["x 0x1f y", "3<C-x>", [0, 0], "x 0x1c y", [0, 5]],
    ["x 0x1f y", "<C-a>", [0, 5], "x 0x20 y", [0, 5]],
    ["x 0x1f y", "<C-a>", [0, 3], "x 0x20 y", [0, 5]],
    ["x 0x1f y", "<C-a>", [0, 2], "x 0x20 y", [0, 5]],
    ["007", "<C-a>", [0, 0], "010", [0, 2]],
    ["0009", "<C-a>", [0, 0], "10", [0, 1]],
    ["08", "<C-a>", [0, 0], "9", [0, 0]],
    ["0b101", "<C-a>", [0, 0], "0b110", [0, 4]],
    ["0b101", "<C-a>", [0, 4], "0b110", [0, 4]],
    ["0b0", "<C-x>", [0, 0], "0b1111111111111111111111111111111111111111111111111111111111111111", [0, 65]],
    ["0b0011", "<C-a>", [0, 0], "0b0100", [0, 5]],
    ["0xff", "<C-a>", [0, 0], "0x100", [0, 4]],
    ["0XAb", "<C-a>", [0, 0], "0Xac", [0, 3]],
    ["0xAB", "<C-a>", [0, 0], "0xAC", [0, 3]],
    ["0x00f", "<C-a>", [0, 0], "0x010", [0, 4]],
    ["0x10", "<C-x>", [0, 0], "0x0f", [0, 3]],
    ["0x0", "<C-x>", [0, 0], "0xffffffffffffffff", [0, 17]],
    ["-0x10", "<C-a>", [0, 0], "-0x11", [0, 4]],
    ["a -0x10", "<C-a>", [0, 0], "a -0x11", [0, 6]],
    ["-007", "<C-a>", [0, 0], "-010", [0, 3]],
    ["0x", "<C-a>", [0, 0], "1x", [0, 0]],
    ["0xg", "<C-a>", [0, 0], "1xg", [0, 0]],
    ["cafe 0x1", "<C-a>", [0, 2], "cafe 0x2", [0, 7]],
    ["ab 0x1f", "<C-a>", [0, 1], "ab 0x20", [0, 6]],
    ["0o17", "<C-a>", [0, 0], "1o17", [0, 0]],
    ["0", "<C-x>", [0, 0], "-1", [0, 1]],
    ["-1", "<C-a>", [0, 0], "0", [0, 0]],
    ["010", "<C-x>", [0, 0], "007", [0, 2]],
    ["00", "<C-x>", [0, 0], "01777777777777777777777", [0, 22]],
    ["0x1f", "10<C-a>", [0, 0], "0x29", [0, 3]],
    ["18446744073709551615", "<C-a>", [0, 0], "-18446744073709551615", [0, 20]],
    ["99999999999999999999", "<C-a>", [0, 0], "18446744073709551615", [0, 19]],
    ["-9223372036854775808", "<C-x>", [0, 0], "-9223372036854775809", [0, 19]],
    ["0xffffffffffffffff", "<C-a>", [0, 0], "0x0000000000000000", [0, 17]],
    ["x0x1", "<C-a>", [0, 0], "x0x2", [0, 3]],
    ["0x1", "<C-a>u", [0, 0], "0x1", [0, 0]],
    ["0x1", "<C-a>.", [0, 0], "0x3", [0, 2]],
    ["1 0x2", "w<C-a>", [0, 0], "1 0x3", [0, 4]],
    ["0b2", "<C-a>", [0, 0], "1b2", [0, 0]],
    ["0B11", "<C-a>", [0, 0], "0B100", [0, 4]],
    ["07 8", "<C-a>", [0, 1], "010 8", [0, 2]],
    ["0x1F", "<C-a>", [0, 0], "0x20", [0, 3]],
    ["0xf9", "<C-a>", [0, 0], "0xfa", [0, 3]],
    ["09", "<C-x>", [0, 0], "8", [0, 0]],
    ["0100", "<C-x>", [0, 0], "0077", [0, 3]],
    ["0x1g", "<C-a>", [0, 3], "0x1g", [0, 3]],
  ])('%j + %s desde %j', (text, keys, cursor, after, end) => {
    const v = run(text, keys, cursor);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('`<C-a>` y `<C-x>` en visual, comparados con Vim 9.1 (#207)', () => {
  // Como `op_addsub` con una selección: en cada línea, el primer número dentro de lo seleccionado; con `g`, cada línea
  // que cambia suma una vez más. Un `-` cuenta solo si está adentro, y el número se lee hasta el borde (salvo tras `$`).
  // El cursor vuelve al principio, es un paso de deshacer aunque no cambie nada y `.` repite con la misma cuenta. Lo
  // esperado sale de `loop.py vim` (`vim -Nu NONE`).
  it.each<[string, string, Pos, string, string, Pos]>([
    ["a 1 b 2", "v$<C-a>", [0, 0], "a 2 b 2", "normal", [0, 0]],
    ["1\n2\n3", "VG<C-a>", [0, 0], "2\n3\n4", "normal", [0, 0]],
    ["1\n2\n3", "VG3<C-x>", [0, 0], "-2\n-1\n0", "normal", [0, 0]],
    ["1\n2\n3", "VGg<C-a>", [0, 0], "2\n4\n6", "normal", [0, 0]],
    ["1\n2\n3", "VG2g<C-a>", [0, 0], "3\n6\n9", "normal", [0, 0]],
    ["0\nx\n0", "VGg<C-a>", [0, 0], "1\nx\n2", "normal", [0, 0]],
    ["1\n2", "VGg<C-a>.", [0, 0], "3\n6", "normal", [0, 0]],
    ["1\n2\n3", "jVj<C-a>k.", [0, 0], "2\n4\n4", "normal", [0, 0]],
    ["a1\nb2\nc3", "l<C-v>jj<C-a>", [0, 0], "a2\nb3\nc4", "normal", [0, 1]],
    ["a1\nb2\nc3", "<C-v>jj<C-a>", [0, 0], "a1\nb2\nc3", "normal", [0, 0]],
    ["a99\nb99", "l<C-v>j<C-a>", [0, 0], "a109\nb109", "normal", [0, 1]],
    ["a 1 2\nb 1\nc 4", "<C-v>j$g<C-a>j.", [0, 0], "a 2 2\nb 4\nc 6", "normal", [1, 0]],
    ["12345", "lvl<C-a>", [0, 0], "12445", "normal", [0, 1]],
    ["12345", "lv$<C-a>", [0, 0], "12346", "normal", [0, 1]],
    ["x 0x0f y", "wvl<C-a>", [0, 0], "x 1x0f y", "normal", [0, 2]],
    ["x 0x0f y", "wv2l<C-a>", [0, 0], "x 0x1f y", "normal", [0, 2]],
    ["x 0x0f y", "wv3l<C-a>", [0, 0], "x 0x10 y", "normal", [0, 2]],
    ["a -1 b", "V<C-a>", [0, 0], "a 0 b", "normal", [0, 0]],
    ["a -1 b", "V2<C-a>", [0, 0], "a 1 b", "normal", [0, 0]],
    ["a 1 b", "V2<C-x>", [0, 0], "a -1 b", "normal", [0, 0]],
    ["-5", "lv<C-a>", [0, 0], "-6", "normal", [0, 1]],
    ["x-1", "v$5<C-a>", [0, 0], "x4", "normal", [0, 0]],
    ["-0x10", "V<C-x>", [0, 0], "-0x0f", "normal", [0, 0]],
    ["a -007 b", "V<C-a>", [0, 0], "a -010 b", "normal", [0, 0]],
    ["a 99", "vl<C-a>", [0, 0], "a 99", "normal", [0, 0]],
    ["x 12 y", "$V<C-a>", [0, 0], "x 13 y", "normal", [0, 0]],
    ["😀1 2", "v<C-a>", [0, 0], "😀1 2", "normal", [0, 0]],
    ["😀1 2", "vl<C-a>", [0, 0], "😀2 2", "normal", [0, 0]],
    ["x 12 y\nz 3", "lvj<C-a>u", [0, 0], "x 12 y\nz 3", "normal", [0, 1]],
    ["x 12 y", "lvl<C-a>U", [0, 0], "x 12 y", "normal", [0, 1]],
    ["x 1 2 3 4\n5", "4lv$<C-a>U", [0, 0], "x 1 3 3 4\n5", "normal", [0, 4]],
    ["ab", "xV<C-a>u", [0, 0], "b", "normal", [0, 0]],
    ["ab", "xV<C-a>uu", [0, 0], "ab", "normal", [0, 0]],
    ["zz\n\n-542-1-5\n-1", "Veew3g<C-a>u<C-r>", [0, 0], "zz\n\n-539-1-5\n-1", "normal", [0, 0]],
    ["b 99\n\nzz\n1", "Velk<C-a>u", [3, 0], "b 99\n\nzz\n1", "normal", [2, 1]],
    ["1 1\n2\n3", "Vjj<C-a>`[", [0, 0], "2 1\n3\n4", "normal", [0, 0]],
    ["1\n2\n3", "Vjj<C-a>`]", [0, 0], "2\n3\n4", "normal", [2, 0]],
    ["a 1", "vl<C-a>gv", [0, 0], "a 1", "visual", [0, 1]],
    ["1", "v2<C-a>3.", [0, 0], "5", "normal", [0, 0]],
    ["1\n2\n3", "qaVj<C-a>q@a", [0, 0], "3\n4\n3", "normal", [0, 0]],
  ])('%j + %s desde %j', (text, keys, cursor, after, mode, end) => {
    const v = run(text, keys, cursor);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });
});

describe('`<C-v>` y las teclas de Ctrl en la línea de comandos, y `:normal` con ellas, comparados con Vim 9.1 (#207)', () => {
  // `<C-v>` escribe la tecla siguiente tal cual o un carácter por su código (`get_literal`), y `:normal` corre lo
  // escrito como teclas: `^A` es Ctrl+a. Un `<C-a>` sin número pita y corta lo que sigue en una macro o un `:normal`, y
  // un `<C-a>` al insertar antes de la primera inserción es un error (E29). Lo esperado sale de `loop.py vim`.
  it.each<[string, string, string, Pos, string]>([
    ['x 41 y', ':norm <C-v><C-a><CR>', 'x 42 y', [0, 3], 'normal'],
    ['x 41 y', ':norm <C-a><CR>', 'x 42 y', [0, 3], 'normal'],
    ['x 41 y', ':norm 3<C-v><C-a><CR>', 'x 44 y', [0, 3], 'normal'],
    ['x 41 y', ':norm <C-x>x<CR>', 'x 4 y', [0, 3], 'normal'],
    ['x 41 y', ':norm <C-q><C-a><CR>u', 'x 41 y', [0, 0], 'normal'],
    ['a1\nb2\nc3', ':%norm <C-v><C-a><CR>', 'a2\nb3\nc4', [2, 1], 'normal'],
    ['a1\nb2\nc3', ':g/./norm 2<C-x><CR>', 'a-1\nb0\nc1', [2, 1], 'normal'],
    ['x 41 y', ':norm <C-v>001<CR>', 'x 42 y', [0, 3], 'normal'],
    ['x 41 y', ':norm <C-v>x18<CR>', 'x 40 y', [0, 3], 'normal'],
    ['x 41 y', ':norm <C-v>u0001<CR>', 'x 42 y', [0, 3], 'normal'],
    ['x 41 y', ':norm A<C-v><Esc>x<CR>', 'x 41 ', [0, 4], 'normal'],
    ['x 41 y', ':norm A!<C-v>027x<CR>', 'x 41 y', [0, 5], 'normal'],
    ['x 41 y', ':norm A<C-v><C-m>z<CR>', 'x 41 y\nz', [1, 0], 'normal'],
    ['x 41 y', ':norm A<lt>Esc>x<CR>', 'x 41 y<Esc>x', [0, 11], 'normal'],
    ['x 41 y', ':s/1/A<C-v>065/<CR>', 'x 4AA y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>65B/<CR>', 'x 4AAB y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>6B/<CR>', 'x 4A\u0006B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>x41B/<CR>', 'x 4AAB y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>X4aB/<CR>', 'x 4AJB y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>xgB/<CR>', 'x 4AgB y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>u00e9B/<CR>', 'x 4AéB y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>U0001F600B/<CR>', 'x 4A😀B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>o101B/<CR>', 'x 4AAB y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>O18B/<CR>', 'x 4A\u00018B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>999/<CR>', 'x 4Aÿ y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>1x4/<CR>', 'x 4A\u0014 y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>u/<CR>', 'x 4A y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v><Esc>/<CR>', 'x 4A\u001b y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v><Tab>/<CR>', 'x 4A\t y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v><Left>/<CR>', 'x 4A<Left> y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v><BS>/<CR>', 'x 4A<BS> y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v><Del>/<CR>', 'x 4A<Del> y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>😀B/<CR>', 'x 4A😀B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v>/B/<CR>', 'x 41 y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-q>aB/<CR>', 'x 4AaB y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v><C-v>B/<CR>', 'x 4A\u0016B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-a>B/<CR>', 'x 4A\u0001B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-x><C-t><C-d>B/<CR>', 'x 4A\u0018\u0014\u0004B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-o><C-g><C-l><C-s><C-y><C-z><C-f>B/<CR>', 'x 4A\u000f\u0007\f\u0013\u0019\u001a\u0006B y', [0, 0], 'normal'],
    ['x 41 y', ':s/1/A<C-v><Left>B<Left><Left><C-v>x43/<CR>', 'x 41 y', [0, 0], 'normal'],
    ['uno dos', ':norm <C-v><C-a>x<CR>', 'uno dos', [0, 0], 'normal'],
    ['uno dos', 'qq<C-a>xq', 'no dos', [0, 0], 'normal'],
    ['uno 1\ndos', 'qq<C-a>jq@q', 'uno 2\ndos', [1, 2], 'normal'],
    ['uno 1\ndos\n3', 'qq<C-a>jq@qx', 'uno 2\ndo\n3', [1, 1], 'normal'],
    ['a\nb', ':%norm <C-v><C-a>x<CR>', 'a\nb', [1, 0], 'normal'],
    ['uno dos', '<C-a>x', 'no dos', [0, 0], 'normal'],
    ['uno dos', '<C-a>x.u', 'no dos', [0, 0], 'normal'],
    ['xy', ':norm ia<C-v><C-a>b<CR>', 'axy', [0, 0], 'normal'],
    ['xy', 'ia<C-a>b<Esc>', 'abxy', [0, 1], 'normal'],
    ['xy', 'i<Esc>:norm ia<C-v><C-a>b<CR>', 'abxy', [0, 1], 'normal'],
    ['xy', 'ib<Esc>:norm ac<C-v><C-a>d<CR>', 'bcbdxy', [0, 3], 'normal'],
    ['xy', 'qqia<C-a>b<Esc>q', 'abxy', [0, 1], 'normal'],
    ['xy', 'rz:norm ia<C-v><C-a>b<CR>', 'azbzy', [0, 2], 'normal'],
    ['x 41 y', ':norm <C-v>x18<CR>@:', 'x 39 y', [0, 3], 'normal'],
    ['x 41 y', ':norm <C-v><C-a><CR>u<C-r>', 'x 42 y', [0, 0], 'normal'],
    // Mientras se escribe el nombre del comando, `<C-a>`, `<C-d>` y `<C-l>` completan en Vim y no escriben nada.
    ['x 41 y', ':s<C-d>/1/Z/<CR>', 'x 4Z y', [0, 0], 'normal'],
    ['x 41 y', ':s<C-l>/1/Z/<CR>', 'x 4Z y', [0, 0], 'normal'],
    ['x 41 y', ':<C-d>s/1/Z/<CR>', 'x 4Z y', [0, 0], 'normal'],
    ['x 41 y', ':norm<C-d> A!<CR>', 'x 41 y!', [0, 6], 'normal'],
    ['x 41 y', ':norm<C-a> A!<CR>', 'x 41 y!', [0, 6], 'normal'],
    ['b\na', ':%sort<C-d><CR>', 'a\nb', [0, 0], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  it('`<C-a>` sin un número dice por qué no sumó', () => {
    expect(run('uno dos', 'w<C-a>').message).toBe('Ctrl+a no encontró un número desde el cursor hasta el final de la línea');
    expect(run('1 uno', 'w<C-x>').message).toBe('Ctrl+x no encontró un número desde el cursor hasta el final de la línea');
    expect(run('uno 1', '<C-a>').message).toBe('');
  });
});

describe('`<C-v>` y `<C-q>` al insertar y al reemplazar, comparados con Vim 9.1 (#207)', () => {
  // `<C-v>` escribe la tecla siguiente tal cual o un carácter por su código (`get_literal`, como en la línea de
  // comandos): Esc, Enter, Tab y las teclas de Ctrl no hacen lo suyo, y lo escrito es lo que repiten `.`, la cuenta,
  // `<C-a>` y `".`. Lo esperado sale de `loop.py vim` (con `--set ai` los que parten la línea con sangría). Vim guarda el
  // carácter 0 como un salto de línea dentro de la línea y `loop.py vim` lo devuelve como `\n`: el motor lo guarda como
  // `\u0000`, en la misma línea.
  it.each<[string, string, string, Pos, string]>([
    ['xy', 'ia<C-v>x41<Esc>', 'aAxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>065<Esc>', 'aAxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>65B<Esc>', 'aABxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>6B<Esc>', 'a\u0006Bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><Esc>b<Esc>', 'a\u001bbxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><Tab>b<Esc>', 'a\u0009bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><CR>b<Esc>', 'a\u000dbxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><C-j>b<Esc>', 'a\u0000bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><Left>b<Esc>', 'a<Left>bxy', [0, 7], 'normal'],
    ['xy', 'ia<C-v><BS>b<Esc>', 'a<BS>bxy', [0, 5], 'normal'],
    ['xy', 'ia<C-v><Del>b<Esc>', 'a<Del>bxy', [0, 6], 'normal'],
    ['xy', 'ia<C-v><Up>b<Esc>', 'a<Up>bxy', [0, 5], 'normal'],
    ['xy', 'ia<C-v>u00e9<Esc>', 'aéxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>U0001F600<Esc>', 'a😀xy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>o101<Esc>', 'aAxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>999<Esc>', 'aÿxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>000b<Esc>', 'a\u0000bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>xg<Esc>', 'agxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>u<Esc>', 'a\u001bxy', [0, 2], 'insert'],
    ['xy', 'ia<C-v><C-v>b<Esc>', 'a\u0016bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-q>x41<Esc>', 'aAxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>.', 'aaAAxy', [0, 2], 'normal'],
    ['xy', '3ia<C-v>x41<Esc>', 'aAaAaAxy', [0, 5], 'normal'],
    ['xy', 'ia<C-v><C-a>b<Esc>', 'a\u0001bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>u', 'xy', [0, 0], 'normal'],
    ['xy', 'Ra<C-v>x41<Esc>', 'aA', [0, 1], 'normal'],
    ['xy', 'Ra<C-v><Esc>b<Esc>', 'a\u001bb', [0, 2], 'normal'],
    ['xy', 'ia<C-v>😀b<Esc>', 'a😀bxy', [0, 3], 'normal'],
    ['xy', 'ia<C-v>1x4b<Esc>', 'a\u0014bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><C-r>b<Esc>', 'a\u0012bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><C-o>b<Esc>', 'a\u000fbxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>x41<BS><Esc>', 'axy', [0, 0], 'normal'],
    ['xy', 'ia<C-v><Esc><BS><Esc>', 'axy', [0, 0], 'normal'],
    ['xy', 'ia<C-v><C-w>b<Esc>', 'a\u0017bxy', [0, 2], 'normal'],
    ['xy', 'qqia<C-v>x41<Esc>q@q', 'aaAAxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><C-c>b<Esc>', 'a\u0003bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>12<Esc>', 'a\u000cxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>1<Esc>b', 'a\u0001xy', [0, 0], 'normal'],
    ['xy', 'ia<C-v>x4<CR>b<Esc>', 'a\u0004\u000abxy', [1, 0], 'normal'],
    ['xy', 'ia<C-v><C-t>b<Esc>', 'a\u0014bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><C-d>b<Esc>', 'a\u0004bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><C-e>b<Esc>', 'a\u0005bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><C-k>b<Esc>', 'a\u000bbxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>`[`]', 'aAxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>x41<C-a><Esc>', 'aAxy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>A<C-a><Esc>', 'aAxyaA', [0, 5], 'normal'],
    ['xy', 'ia<C-v><C-v><Esc>', 'a\u0016xy', [0, 1], 'normal'],
    ['  xy', 'A<CR><C-v><Tab>b<Esc>', '  xy\u000a  \u0009b', [1, 3], 'normal'],
    ['  xy', 'A<CR><C-v>x41<Esc>', '  xy\u000a  A', [1, 2], 'normal'],
    ['  xy', 'o<C-v><Esc><Esc>', '  xy\u000a  \u001b', [1, 2], 'normal'],
    ['ab😀c', 'lR<C-v>x41<Esc>', 'aA😀c', [0, 1], 'normal'],
    ['ab😀c', 'llR<C-v>x41<Esc>', 'abAc', [0, 2], 'normal'],
    ['xy', 'Ra<C-v><Tab><Esc>', 'a\u0009', [0, 1], 'normal'],
    ['xy', 'Ra<C-v>x41<BS><BS><Esc>', 'xy', [0, 0], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>gi<C-v>u00e9<Esc>', 'aAéxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>:norm .<CR>', 'aaAAxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><Esc><Esc>".p', 'a\u001ba\u001bxy', [0, 3], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>:norm A<C-v><C-v>x42<CR>', 'aAxyB', [0, 4], 'normal'],
    ['a\u000ab', 'ia<C-v>x41<Esc>j.', 'aAa\u000aaAb', [1, 1], 'normal'],
    ['xy', 'ia<C-v>x41<C-o>0b<Esc>', 'baAxy', [0, 0], 'normal'],
    ['xy', 'ia<C-v><C-o>0b<Esc>', 'a\u000f0bxy', [0, 3], 'normal'],
    ['xy', 'ia<C-v>U1F600<Esc>', 'a😀xy', [0, 1], 'normal'],
    ['xy', 'ia<C-v>o777b<Esc>', 'aÿbxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>o8b<Esc>', 'a8bxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>x4G<Esc>', 'a\u0004Gxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v>u12345<Esc>', 'aሴ5xy', [0, 2], 'normal'],
    ['xy', '2ia<C-v><Esc><Esc>', 'a\u001ba\u001bxy', [0, 3], 'normal'],
    ['xy', 'ia<C-v><CR><Esc>.', 'aa\u000d\u000dxy', [0, 2], 'normal'],
    ['xy', 'ia<C-v><Left><Esc>u', 'xy', [0, 0], 'normal'],
    ['xy', 'cwz<C-v>x41<Esc>', 'zA', [0, 1], 'normal'],
    ['xy z', 'cwz<C-v>x41<Esc>w.', 'zA zA', [0, 4], 'normal'],
    ['xy', 'A<C-v>x41<C-w><Esc>', 'xy', [0, 1], 'normal'],
    ['ab cd', 'A<C-v>x20e<C-w><Esc>', 'ab cd ', [0, 5], 'normal'],
    ['xy', 'ia<C-v><C-r>a<Esc>', 'a\u0012axy', [0, 2], 'normal'],
    ['xy', 'i<C-v>0<Esc>', '\u0000xy', [0, 0], 'normal'],
    ['xy', 'i<C-v>00<C-v>01<Esc>', '\u0000\u0001xy', [0, 1], 'normal'],
    ['xy', 'qqi<C-v><Esc>q@q', '\u001bq@qxy', [0, 4], 'insert'],
    ['xy', 'ia<C-v>x41<Esc>A<C-a><C-a><Esc>', 'aAxyaAaA', [0, 7], 'normal'],
    // En reemplazar, el nombre de una tecla pisa un solo carácter; `.` pisa con sus letras, una cada una.
    // Tras una flecha, `.`, `<C-a>` y `".` corren el primer carácter de `<C-v>` como tecla (Vim pierde el `<C-v>`).
    // Lo demás se repite con su `<C-v>`: un `0` así no es `0<C-d>`, y una cifra se anota por su código (`<C-v>048`); una
    // `x` o una `u` no, y al repetirla empieza una cuenta, como en Vim (`ia<C-v>x78b<Esc>.`).
    ['xy z', 'a<Left><C-v><Esc>b<Esc>A<C-a><Esc>', '\u001bbxy z', [0, 1], 'normal'],
    ['xy z', 'a<Left><C-v><CR>b<Esc>A<C-a><Esc>', '\u000dbxy z\u000ab', [1, 0], 'normal'],
    ['        xy', '2A<C-v>x30<C-d><Esc>', 'xy00', [0, 3], 'normal'],
    ['xy', '3ia<C-v>065<Esc>', 'aAaAaAxy', [0, 5], 'normal'],
    ['xy', 'ia<C-v>x78b<Esc>.', 'axa\u000bbxy', [0, 3], 'normal'],
    ['xy', 'ia<C-v>u0075b<Esc>.', 'aua\u000bbxy', [0, 3], 'normal'],
    ['xy', '2ia<C-v>o1<Esc>', 'a\u0001a\u0001xy', [0, 3], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>".p', 'aAaAxy', [0, 3], 'normal'],
    ['xy', 'ia<C-v>x41<Esc>@.', 'aAAxy', [0, 3], 'insert'],
    ['xy', 'qqa<C-v>x30<C-d><Esc>q@q', 'x00y', [0, 2], 'normal'],
    ['    xy', 'A<C-v>x30<C-d><Esc>', 'xy0', [0, 2], 'normal'],
    ['    xy\u000a    ab', 'A<C-v>048<C-d><Esc>j.', 'xy0\u000aab0', [1, 2], 'normal'],
    ['    xy', '2A<C-v>x5e<C-d><Esc>', 'xy^^', [0, 3], 'normal'],
    ['    xy\u000a    ab', 'A<C-v>x30<Esc>jA<C-a><C-d><Esc>', '    xy0\u000aab0', [1, 2], 'normal'],
    ['xyzabcdefg', 'R<C-v><Left><Esc>', '<Left>yzabcdefg', [0, 5], 'normal'],
    ['xy', 'a<C-v><C-t>b<Esc>.', 'x\u0014b\u0014by', [0, 4], 'normal'],
    ['xy', 'ab<Left><C-v>x41<Esc>.', 'xAAby', [0, 1], 'normal'],
    ['xy', 'a<Left><C-v><Esc>b<Esc>.', '\u001bbxy', [0, 0], 'normal'],
    ['xyzabcdefg', 'R<C-v><Up>b<Esc>.', '<Up><Up>bdefg', [0, 8], 'normal'],
    ['xyz', 'R<C-v><Left><Esc>u', 'xyz', [0, 0], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });
});

describe('`<C-q>` en normal y en visual es `<C-v>`, comparado con Vim 9.1 (#207)', () => {
  // En Vim, `<C-q>` abre el visual por bloque como `<C-v>` (`nv_visual`), y en visual cambia a bloque o sale de él. En
  // una macro se guarda tal cual (`^Q`). Lo esperado sale de `loop.py vim`.
  it.each<[string, string, string, Pos, string]>([
    ['abc\u000adef\u000aghi', '<C-q>jlx', 'c\u000af\u000aghi', [0, 0], 'normal'],
    ['abc\u000adef\u000aghi', '<C-q>jl', 'abc\u000adef\u000aghi', [1, 1], 'visual-block'],
    ['abc\u000adef\u000aghi', 'v<C-q>jlx', 'c\u000af\u000aghi', [0, 0], 'normal'],
    ['abc\u000adef\u000aghi', 'V<C-q>', 'abc\u000adef\u000aghi', [0, 0], 'visual-block'],
    ['abc\u000adef\u000aghi', 'lv<C-q><C-q>', 'abc\u000adef\u000aghi', [0, 1], 'normal'],
    ['abc\u000adef\u000aghi', 'l<C-q>jvd', 'af\u000aghi', [0, 1], 'normal'],
    ['abc\u000adef\u000aghi', 'l<C-q>jdj.', 'ac\u000ad\u000agi', [1, 0], 'normal'],
    ['abc\u000adef\u000aghi', '<C-q>jI#<Esc>', '#abc\u000a#def\u000aghi', [0, 0], 'normal'],
    ['abc\u000adef\u000aghi', 'l<C-q>j$A#<Esc>', 'abc#\u000adef#\u000aghi', [0, 1], 'normal'],
    ['abc\u000adef\u000aghi', '<C-q>jlr#u', 'abc\u000adef\u000aghi', [0, 0], 'normal'],
    ['abc\u000adef\u000aghi', '<C-q>jl<Esc>gvd', 'c\u000af\u000aghi', [0, 0], 'normal'],
    ['abc\u000adef\u000aghi', 'l<C-q>jy$p', 'abcb\u000adefe\u000aghi', [0, 3], 'normal'],
    ['abc\u000adef\u000aghi', '<C-q>jl<C-c>`<', 'abc\u000adef\u000aghi', [0, 0], 'normal'],
    ['abc\u000adef\u000aghi', '2<C-q>', 'abc\u000adef\u000aghi', [0, 1], 'visual-block'],
    ['abc\u000adef\u000aghi', '"a<C-q>jd"ap', 'bc\u000aef\u000aghi', [0, 0], 'normal'],
    ['abc\u000adef\u000aghi', 'qa<C-q>jxq"ap', 'b\u0011jxc\u000aef\u000aghi', [0, 3], 'normal'],
    ['abc\u000adef\u000aghi', 'qa<C-q>jxqj@a', 'bc\u000af\u000ahi', [1, 0], 'normal'],
    ['abc\u000adef\u000aghi', ':norm <C-v><C-q>jx<CR>', 'bc\u000aef\u000aghi', [0, 0], 'normal'],
    ['a😀b\u000acd😀e\u000afgh', 'l<C-q>jd', 'ab\u000ac e\u000afgh', [0, 1], 'normal'],
    ['uno dos\u000atres cuatro', 'w<C-q>jec#<Esc>', 'uno #\u000atres#', [0, 4], 'normal'],
    ['uno dos\u000atres cuatro', '<C-q>joU', 'Uno dos\u000aTres cuatro', [0, 0], 'normal'],
    ['12 34\u000a56 78', '<C-q>jl<C-a>', '13 34\u000a57 78', [0, 0], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });
});

describe('el operador forzado por bloque (`d<C-v>j`, `y<C-q>jP`), comparado con Vim 9.1 (#207)', () => {
  // En Vim (`o_CTRL-V`, `do_pending_operator`), `<C-v>` o `<C-q>` entre el operador y el movimiento hace que el operador
  // tome el bloque visual que va de donde estaba el cursor (el principio del objeto, con un objeto de texto) a donde lo
  // dejó el movimiento, incluido. `.` repite el operador con el movimiento desde el cursor. Lo esperado sale de
  // `loop.py vim`.
  it.each<[string, string, Pos, string, Pos, string]>([
    ['abcdef\u000aghijkl\u000amnopqr', 'd<C-v>jl', [0, 1], 'acdef\u000agijkl\u000amnopqr', [0, 2], 'normal'],
    ['abcdef\u000aghijkl\u000amnopqr', 'd<C-q>jl', [0, 1], 'acdef\u000agijkl\u000amnopqr', [0, 2], 'normal'],
    ['abcdef\u000aghijkl\u000amnopqr', 'd<C-v>jgvd', [0, 1], 'adef\u000agjkl\u000amnopqr', [0, 1], 'normal'],
    ['abcdef\u000aghijkl\u000amnopqr', 'y<C-v>jlP', [0, 1], 'abbcdef\u000aghhijkl\u000amnopqr', [0, 2], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>jwj.', [0, 0], 'bc def\u000ahi kl\u000amnopqr', [1, 3], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>2ju', [0, 4], 'abc def\u000aghi jkl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>3j', [0, 4], 'abc ef\u000aghi kl\u000amno qr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'jd<C-v>kx', [0, 4], 'abc f\u000aghi kl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>w', [0, 0], 'ef\u000aghi jkl\u000amno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>w', [0, 4], 'abc \u000aghi jkl\u000amno pqr', [0, 3], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>e', [0, 0], ' def\u000aghi jkl\u000amno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>$', [0, 1], 'a\u000aghi jkl\u000amno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>G', [0, 4], 'ef\u000akl\u000aqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'jd<C-v>gg', [0, 4], 'ef\u000akl\u000amno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>/q<CR>', [0, 4], 'abc f\u000aghi l\u000amno r', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'jmakd<C-v>`a', [0, 4], 'abc ef\u000aghi kl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'jmakd<C-v>\'a', [0, 4], 'ef\u000akl\u000amno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>`a', [0, 4], 'abc def\u000aghi jkl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'c<C-v>jX<Esc>', [0, 4], 'abc Xef\u000aghi Xkl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'c<C-v>jX<Esc>u', [0, 4], 'abc def\u000aghi jkl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'c<C-v>jX<Esc>jb.', [0, 4], 'abc Xef\u000aXhi Xkl\u000aXno pqr', [1, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'c<C-v>w', [0, 0], ' def\u000aghi jkl\u000amno pqr', [0, 0], 'insert'],
    ['abc def\u000aghi jkl\u000amno pqr', 'y<C-v>jgv', [0, 4], 'abc def\u000aghi jkl\u000amno pqr', [1, 4], 'visual-block'],
    ['abc def\u000aghi jkl\u000amno pqr', 'y<C-v>kl', [1, 4], 'abc def\u000aghi jkl\u000amno pqr', [0, 5], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'gU<C-v>jl', [0, 4], 'abc Def\u000aghi Jkl\u000amno pqr', [0, 5], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'g~<C-q>je', [0, 0], 'Abc def\u000aGhi jkl\u000amno pqr', [0, 2], 'normal'],
    ['ABC DEF\u000aGHI JKL', 'gu<C-v>jll', [0, 1], 'AbC DEF\u000aGhI JKL', [0, 3], 'normal'],
    ['abc def\u000aghi jkl', 'g?<C-v>jl`[', [0, 1], 'aoc def\u000agui jkl', [0, 1], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>jd<C-v>j1v', [0, 4], 'abc f\u000aghi l\u000amno pqr', [1, 4], 'visual-block'],
    ['abc def\u000aghi jkl\u000amno pqr', '":d<C-v>j', [0, 4], 'abc def\u000aghi jkl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', '"_d<C-v>jP', [0, 4], 'abc ef\u000aghi kl\u000amno pqr', [0, 4], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', '"ad<C-v>j"ap', [0, 4], 'abc edf\u000aghi kjl\u000amno pqr', [0, 5], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'lld<C-v>d', [0, 0], ' def\u000aghi jkl\u000amno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'lld<C-v>2d', [0, 0], ' def\u000a jkl\u000amno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'y2<C-v>_j0P', [1, 5], 'abc def\u000aghi jkl\u000akmno pqr\u000aq', [2, 0], 'normal'],
    ['f(a,\u000a  b)\u000ax', 'd<C-v>i(', [0, 2], 'f(,\u000a  )\u000ax', [0, 2], 'normal'],
    ['f(a,\u000a  b)\u000ax', 'd<C-v>a(', [0, 2], 'f\u000a \u000ax', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'd<C-v>iw', [0, 5], 'abc \u000aghi jkl', [0, 3], 'normal'],
    ['abc def\u000aghi jkl', 'd<C-v>aw', [0, 1], 'def\u000aghi jkl', [0, 0], 'normal'],
    ['"str" end\u000ax', 'c<C-v>i"<C-o>x<Esc>$p', [0, 2], '"end \u000ax', [0, 4], 'normal'],
    ['"str" end\u000ax', 'gU<C-v>a"', [0, 2], '"STR" End\u000ax', [0, 0], 'normal'],
    ['"str" end\u000ax', 'g?<C-v>2i"`]', [0, 2], '"fge" end\u000ax', [0, 5], 'normal'],
    ['abc def\u000aghi jkl', 'd<C-v>0', [0, 0], 'abc def\u000aghi jkl', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'c<C-v>0X<Esc>', [0, 0], 'Xabc def\u000aghi jkl', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'd<C-v>0x.', [0, 0], 'c def\u000aghi jkl', [0, 0], 'normal'],
    ['  abc def\u000aghi jkl', 'd<C-v>^', [0, 2], '  abc def\u000aghi jkl', [0, 2], 'normal'],
    ['one\u000atwo three', 'c<C-v>5|ab<Esc>gvd', [0, 2], 'onbe\u000atwo three', [0, 2], 'normal'],
    ['one\u000atwo three', 'g~2V<C-v>0j.', [0, 1], 'ONe\u000aTwo three', [1, 0], 'normal'],
    ['one\u000atwo three', 'ldv0j.', [0, 1], '\u000awo three', [1, 0], 'normal'],
    ['abc def\u000aghi jkl', 'y<C-v>}P', [0, 2], 'abc defc def\u000aghi jkli jkl', [0, 2], 'normal'],
    ['abc def\u000aghi jkl', 'y<C-v>WP', [0, 4], 'abc defdef\u000aghi jkl', [0, 4], 'normal'],
    ['a\u000abb\u000accc', 'y<C-v>WP', [0, 0], 'aa\u000abb\u000accc', [0, 0], 'normal'],
    ['word😀 x\u000aé y z\u000aabc', 'd<C-v>j', [0, 4], 'word x\u000aé y \u000aabc', [0, 4], 'normal'],
    ['word😀 x\u000aé y z\u000aabc', 'y2<C-v>_p', [1, 4], 'word😀 x\u000aé yy z z\u000aabcc', [1, 3], 'normal'],
    ['abc def\u000aghi jkl', 'dv<C-v>jl', [0, 1], 'ac def\u000agi jkl', [0, 2], 'normal'],
    ['abc def\u000aghi jkl', 'd<C-v>vjl', [0, 1], 'ahi jkl', [0, 2], 'normal'],
    ['abc def\u000aghi jkl', 'd<C-v>Vx', [0, 1], 'abc def\u000aghi jkl', [0, 1], 'normal'],
    ['abc def\u000aghi jkl', 'd<C-v>fz', [0, 1], 'abc def\u000aghi jkl', [0, 1], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'qad<C-v>jqw@a', [0, 0], 'bc ef\u000ahi kl\u000amno pqr', [0, 3], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', ':norm d<C-v>j<CR>', [0, 0], 'mno pqr', [0, 0], 'normal'],
    ['abc def\u000aghi jkl\u000amno pqr', 'd<C-v>j3.', [0, 0], 'c def\u000ai jkl\u000ano pqr', [0, 0], 'normal'],
    ['abcdef\u000aab\u000axyz', 'd<C-v>2$', [0, 1], 'a\u000aa\u000axyz', [0, 0], 'normal'],
    ['ab\u000aabcdef\u000axyz', 'd<C-v>2$', [0, 1], 'a\u000aa\u000axyz', [0, 0], 'normal'],
    ['abc def\u000aab cd\u000axyz', 'c<C-v>eX<Esc>j0.', [0, 0], 'X def\u000aX cd\u000axyz', [1, 0], 'normal'],
    ['abc def\u000aab cd\u000axyz', 'c<C-v>eX<Esc>j0.u', [0, 0], 'X def\u000aab cd\u000axyz', [1, 0], 'normal'],
    ['abc def   \u000axy\u000alonger line here  ', 'd<C-v>g_', [0, 0], '\u000axy\u000alonger line here  ', [0, 0], 'normal'],
    ['abc def   \u000axy\u000alonger line here  ', 'y<C-v>g_P', [0, 4], 'abc def   def   \u000axy\u000alonger line here  ', [0, 4], 'normal'],
    ['abc def   \u000axy\u000alonger line here  ', 'c<C-v>g_X<Esc>', [0, 4], 'abc X\u000axy\u000alonger line here  ', [0, 4], 'normal'],
    ['short\u000aa much longer line\u000amid len line', 'd2<C-v>g_', [1, 10], 'short\u000aa much lon\u000amid len li', [1, 9], 'normal'],
    ['é ñandú café\u000aabc😀def ghi\u000a日本語 text\u000aplain words', 'lly<C-v>2_P', [0, 0], 'é ññandú café\u000aabcc😀def ghi\u000a日本語 text\u000aplain words', [0, 2], 'normal'],
    ['é ñandú café\u000aabc😀def ghi\u000a日本語 text\u000aplain words', 'y<C-v>2_gv<Esc>', [0, 2], 'é ñandú café\u000aabc😀def ghi\u000a日本語 text\u000aplain words', [1, 2], 'normal'],
    ['é ñandú café\u000aabc😀def ghi\u000a日本語 text\u000aplain words', 'y<C-v>2_P', [1, 10], 'é ñandú café\u000aabc😀def ghhi\u000a日本語 textt\u000aplain words', [1, 10], 'normal'],
    ['é ñandú café\u000aabc😀def ghi\u000a日本語 text\u000aplain words', 'y<C-v>2yP', [1, 10], 'é ñandú café\u000aabc😀def ghhi\u000a日本語 textt\u000aplain words', [1, 10], 'normal'],
  ])('%j + %s desde %j', (text, keys, start, after, end, mode) => {
    const v = run(text, keys, start);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });
});

describe('`r<C-v>` y `r<C-q>` con un carácter literal, comparados con Vim 9.1 (#207)', () => {
  // `nv_replace` lee el carácter con `get_literal`, como al insertar: un código en decimal, hexadecimal, octal o
  // Unicode, o la tecla tal cual (Esc, Enter y Tab no hacen lo suyo). La tecla que corta la cuenta hace lo suyo después
  // (`r<C-v>65l` mueve). Lo esperado sale de `loop.py vim`; Vim guarda el carácter 0 como `\n` dentro de la línea y el
  // motor como `\u0000`.
  it.each<[string, string, string, Pos]>([
    ['abcd\u000aefgh', 'r<C-v>065', 'Abcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>65l', 'Abcd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v>x41', 'Abcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>x4l', '\u0004bcd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v>xgl', 'gbcd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v>o101l.', 'AAcd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v>u00e9', 'ébcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>U0001F600', '😀bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>u1F600', 'ὠbcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>999', 'ÿbcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>😀', '😀bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v><Esc>', '\u001bbcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v><CR>', '\u000dbcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v><Tab>', '\u0009bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v><C-v>', '\u0016bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>6<Esc>', '\u0006bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>000', '\u0000bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v>010', '\u0000bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v><C-j>', '\u0000bcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-v><Left>', 'abcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', 'r<C-q>066', 'Bbcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', '3r<C-v>065', 'AAAd\u000aefgh', [0, 2]],
    ['abcd\u000aefgh', '2r<C-v>u00e9', 'éécd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v>065l.', 'AAcd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v>x41l.', 'AAcd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v><Esc>l.', '\u001b\u001bcd\u000aefgh', [0, 1]],
    ['abcd\u000aefgh', 'r<C-v>065u', 'abcd\u000aefgh', [0, 0]],
    ['abcd\u000aefgh', ':norm r<C-v><C-v>065<CR>', 'Abcd\u000aefgh', [0, 0]],
    ['one two three\u000a  four', 'r<C-v>65lj.', 'Ane two three\u000a Afour', [1, 1]],
    ['one two three\u000a  four', '3r<C-v>x4lw.', '\u0004\u0004\u0004 \u0004\u0004\u0004 three\u000a  four', [0, 6]],
    ['one two three\u000a  four', 'i<C-o>r<C-v>65l<Esc>', 'lAne two three\u000a  four', [0, 0]],
    ['one two three\u000a  four', 'A<C-o>r<C-v>12wx<Esc>', 'one two thre\u000cwx\u000a  four', [0, 14]],
    ['one two three\u000a  four', 'i<C-o>r<C-v>6<Esc>u', 'one two three\u000a  four', [0, 0]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });

  // En visual, `r<C-v>` pone el mismo carácter en toda la selección (`nv_replace` con `VIsual_active`). Una tecla sin
  // código (`<Left>`) no es un carácter, y la selección sigue, como con `r<Esc>`.
  it.each<[string, string, string, Pos, string]>([
    ['abcd\u000aefgh', 'vlr<C-v>065', 'AAcd\u000aefgh', [0, 0], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-v>x41', 'AAcd\u000aefgh', [0, 0], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-v>65l', 'AAcd\u000aefgh', [0, 1], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-v>65jl', 'AAcd\u000aefgh', [1, 1], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-v><Esc>', '\u001b\u001bcd\u000aefgh', [0, 0], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-v><CR>', '\u000d\u000dcd\u000aefgh', [0, 0], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-v>010', '\u0000\u0000cd\u000aefgh', [0, 0], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-q>066', 'BBcd\u000aefgh', [0, 0], 'normal'],
    ['abcd\u000aefgh', 'Vr<C-v>u00e9', 'éééé\u000aefgh', [0, 0], 'normal'],
    ['abcd\u000aefgh', 'vlr<C-v>065j.', 'AAcd\u000aAAgh', [1, 0], 'normal'],
    ['abcd\u000aefgh', '<C-v>jlr<C-v>065', 'AAcd\u000aAAgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vlr<C-v>6<Esc>', '\u0006\u0006😀d\u000aefgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vlr<C-v>6<Esc>x', '\u0006😀d\u000aefgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', '<C-v>jlr<C-v>65l', 'AA😀d\u000aAAgh', [0, 1], 'normal'],
    ['ab😀d\u000aefgh', '<C-v>jlr<C-v>x41j.', 'AA😀d\u000aAAgh', [1, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vlr<C-v>065u', 'ab😀d\u000aefgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vjr<C-v>u00e9', 'éééé\u000aéfgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vlr<C-v>😀', '😀😀😀d\u000aefgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vlr<C-v><C-v>', '\u0016\u0016😀d\u000aefgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vlr<C-v>65gv', 'AA😀d\u000aefgh', [0, 1], 'visual'],
    ['ab😀d\u000aefgh', 'Vr<C-v>U0001F600', '😀😀😀😀\u000aefgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', 'vlr<C-v><Left>', 'ab😀d\u000aefgh', [0, 1], 'visual'],
    ['ab😀d\u000aefgh', 'vlr<C-v><Left>x', '😀d\u000aefgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', '<C-v>jlr<C-v><Left>x', '😀d\u000agh', [0, 0], 'normal'],
    // En un bloque, un carácter de control ocupa una columna, como en `mb_char2cells` de Vim, aunque se vea `^C`.
    ['abcd\u000aefgh', '<C-v>j$r<C-q><C-c>x', '\u0003\u0003\u0003\u000a\u0003\u0003\u0003\u0003', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', '<C-v>jr<C-v>000', '\u0000b😀d\u000a\u0000fgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', '<C-v>jr<C-v><CR>', '\u000db😀d\u000a\u000dfgh', [0, 0], 'normal'],
    ['ab😀d\u000aefgh', '<C-v>j$r<C-v>x4l', '\u0004\u0004\u0004\u0004\u0004\u000a\u0004\u0004\u0004\u0004', [0, 1], 'normal'],
    ['é ñandú café\u000aabc😀def ghi\u000aplain', '<C-v>2lr<C-v><Tab>', '\u0009\u0009\u0009andú café\u000aabc😀def ghi\u000aplain', [0, 0], 'normal'],
    ['one two three\u000a  four\u000afive', '<C-v>jlr<C-q><Tab>x', '\u0009e two three\u000a\u0009\u0009four\u000afive', [0, 0], 'normal'],
    // Uno que se ve como `<85>` cuenta dos columnas, como un emoji (`loop.py vim` parte la línea en U+0085: lo esperado
    // sale de los bytes que dejó Vim).
    ['abcdefgh\u000aefghijkl', '<C-v>jlllr<C-v>u0085', '\u0085\u0085efgh\u000a\u0085\u0085ijkl', [0, 0], 'normal'],
    ['abcdefgh\u000aefghijkl', '<C-v>jllr<C-v>u0085', '\u0085 defgh\u000a\u0085 hijkl', [0, 0], 'normal'],
    ['one two three\u000a  four\u000afive', '<C-v>j$r<C-v>6<Esc>', '\u0006'.repeat(13) + '\u000a' + '\u0006'.repeat(6) + '\u000afive', [0, 0], 'normal'],
  ])('en visual: %j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  it('la `q` que corta la cuenta y cierra la grabación no queda en la macro', () => {
    // En Vim, `get_recorded` quita la `q` que detuvo la grabación. Aquí no se compara con `loop.py vim`: al grabar
    // alrededor de `r<C-v>`, Vim mete una tecla de espera (`<80><fd>a`) en el registro.
    const v = run('abcd\u000aefgh', 'qbr<C-v>65qG:put b<CR>');
    expect(v.text).toBe('Abcd\u000aefgh\u000ar\u001665');
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('`"_y` y `r<Esc>` en visual', () => {
  // `"_y` no copia nada y no mueve `'[` ni `']`: `op_yank` de Vim sale antes de anotarlos con el agujero negro. Sin una
  // copia antes, `` `] `` falla y el cursor no se mueve.
  it.each<[string, string, string, Pos, string]>([
    ['abc def ghi\u000axyz uvw rst', 'jyw"_yiwk`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw"_ylk`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jywv"_yk`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw<C-v>l"_yk`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jywV"_yk`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'w"_yiw0`]', 'abc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'w"_yiw0`[', 'abc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw"_2yyk`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw"_yyk\']', 'abc def ghi\u000axyz uvw rst', [1, 0], 'normal'],
    ['ab😀d efg\u000ahij 😀k lm\u000anop', 'jyw"_yek`]', 'ab😀d efg\u000ahij 😀k lm\u000anop', [1, 4], 'normal'],
    ['ab😀d efg\u000ahij 😀k lm\u000anop', 'w"_y$`]', 'ab😀d efg\u000ahij 😀k lm\u000anop', [0, 2], 'normal'],
    ['ab😀d efg\u000ahij 😀k lm\u000anop', 'yl<C-v>jl"_yG`]', 'ab😀d efg\u000ahij 😀k lm\u000anop', [0, 1], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw"_yw`]x', 'abc def ghi\u000axyz vw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', '"ayw"_"byww`[', 'abc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw"_"ayeggv`]', 'abc def ghi\u000axyz uvw rst', [1, 2], 'visual'],
    // `:y _` tampoco: `:yank` pasa por el mismo `op_yank`. Con otro registro, sí.
    ['abc def ghi\u000axyz uvw rst', 'jyw:y _<CR>k`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw:1,2y _<CR>`]', 'abc def ghi\u000axyz uvw rst', [1, 4], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'w:y _<CR>0`]', 'abc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'jyw:y a<CR>k`]', 'abc def ghi\u000axyz uvw rst', [1, 10], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  // `r<Esc>` cancela el `r` y la selección sigue, como `normal_cmd` de Vim (`clearop` sin salir del visual), también por
  // caracteres y por líneas; la tecla siguiente hace lo suyo sobre la misma selección.
  it.each<[string, string, string, Pos, string]>([
    ['abc def ghi\u000axyz uvw rst', 'vlr<Esc>', 'abc def ghi\u000axyz uvw rst', [0, 1], 'visual'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Esc>d', 'c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vjr<Esc>x', 'yz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'Vr<Esc>d', 'xyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', '3vr<Esc>d', ' def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', '<C-v>jr<Esc>d', 'bc def ghi\u000ayz uvw rst', [0, 0], 'normal'],
    ['ab😀d efg\u000ahij 😀k lm\u000anop', 'llvlr<Esc>d', 'ab efg\u000ahij 😀k lm\u000anop', [0, 2], 'normal'],
    ['ab😀d efg\u000ahij 😀k lm\u000anop', 'vjr<Esc>gvd', 'ij 😀k lm\u000anop', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Esc>rx', 'xxc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Esc>r<Esc>~', 'ABc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Esc>u', 'abc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Esc><Esc>l', 'abc def ghi\u000axyz uvw rst', [0, 2], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('`r` con una tecla especial en visual', () => {
  // Una flecha, `<BS>` o `<Del>` cancelan el `r` y la selección sigue, como con `<Esc>`: `nv_replace` de Vim llama a
  // `clearopbeep` sin salir del visual cuando la tecla no es un carácter. La tecla siguiente hace lo suyo sobre la misma
  // selección.
  it.each<[string, string, string, Pos, string]>([
    ['abc def ghi\u000axyz uvw rst', 'vlr<Up>', 'abc def ghi\u000axyz uvw rst', [0, 1], 'visual'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Up>d', 'c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<BS>d', 'c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Down>x', 'c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Left>d', 'c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Right>d', 'c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Del>d', 'c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'Vr<Up>d', 'xyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vjr<BS>x', 'yz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', '<C-v>jr<Up>d', 'bc def ghi\u000ayz uvw rst', [0, 0], 'normal'],
    // El pitido corta la macro: la selección sigue y lo que quedaba de la macro no corre (con `<Esc>`, sí).
    ['abc def ghi\u000aXYZ UVW RST\u000amno pqr', 'qavlr<Up>dqj0@a', 'c def ghi\u000aXYZ UVW RST\u000amno pqr', [1, 1], 'visual'],
    ['abc def ghi\u000aXYZ UVW RST\u000amno pqr', 'qavlr<BS>xqj0@a', 'c def ghi\u000aXYZ UVW RST\u000amno pqr', [1, 1], 'visual'],
    ['abc def ghi\u000aXYZ UVW RST\u000amno pqr', 'qavlr<Del>xqj0@a', 'c def ghi\u000aXYZ UVW RST\u000amno pqr', [1, 1], 'visual'],
    ['abc def ghi\u000aXYZ UVW RST\u000amno pqr', 'qa<C-v>jr<Up>dqj@a', 'bc def ghi\u000aYZ UVW RST\u000amno pqr', [2, 0], 'visual-block'],
    ['abc def ghi\u000aXYZ UVW RST\u000amno pqr', 'qavlr<Esc>xqj0@a', 'c def ghi\u000aZ UVW RST\u000amno pqr', [1, 0], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  // `<Tab>` y `<CR>` sí son caracteres: por caracteres y por líneas, cada uno de la selección pasa a ser un tab o un
  // `\r`, sin partir la línea (en visual, `nv_replace` no trata `<CR>` aparte; eso es solo del `r` en normal).
  it.each<[string, string, string, Pos, string]>([
    ['abc def ghi\u000axyz uvw rst', 'vlr<Tab>', '\u0009\u0009c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<CR>', '\u000d\u000dc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<C-i>', '\u0009\u0009c def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<C-m>', '\u000d\u000dc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'Vr<Tab>', '\u0009'.repeat(11) + '\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vjr<CR>', '\u000d'.repeat(11) + '\u000a\u000dyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', '3vr<CR>', '\u000d\u000d\u000d def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Tab>u', 'abc def ghi\u000axyz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', 'vlr<Tab>gv', '\u0009\u0009c def ghi\u000axyz uvw rst', [0, 1], 'visual'],
    // En un bloque, `<Tab>` también: un tab por línea del bloque.
    ['abc def ghi\u000axyz uvw rst', '<C-v>jr<Tab>', '\u0009bc def ghi\u000a\u0009yz uvw rst', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst', '<C-v>jr<C-i>', '\u0009bc def ghi\u000a\u0009yz uvw rst', [0, 0], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('`q` y `@` en visual', () => {
  // `q` en visual es la de normal (`nv_record`): cierra la grabación y la selección sigue, o abre una con el registro
  // siguiente. `@` también (`nv_at`): las teclas del registro llegan a la selección.
  it.each<[string, string, string, Pos, string]>([
    ['abc def\u000aghi jkl', 'qqvq@q', 'abc def\u000aghi jkl', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qavlq<Esc>0@a', 'abc def\u000aghi jkl', [0, 1], 'visual'],
    ['abc def\u000aghi jkl', 'qavlqd', 'c def\u000aghi jkl', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qavlq<Esc>j0@ad', 'abc def\u000ai jkl', [1, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qaVq<Esc>j@ad', 'abc def', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qa<C-v>jlq<Esc>gg0@ad', 'c def\u000ai jkl', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qawvlq<Esc>0@ax', 'abc f\u000aghi jkl', [0, 4], 'normal'],
    ['abc def\u000aghi jkl', 'qawvlqx0@a', 'abc f\u000aghi jkl', [0, 5], 'visual'],
    // Abrir la grabación con la selección puesta.
    ['abc def\u000aghi jkl', 'vqad', 'bc def\u000aghi jkl', [0, 0], 'normal'],
    // `@` en visual, con cuenta, con `@@` y con un registro vacío (falla, y la selección sigue).
    ['abc def\u000aghi jkl', 'qqxqvl@q', ' def\u000aghi jkl', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qqwqvl@q', 'abc def\u000aghi jkl', [1, 0], 'visual'],
    ['abc def\u000aghi jkl', 'qqwqvl@qd', 'abc hi jkl', [0, 4], 'normal'],
    ['abc def\u000aghi jkl', 'qqwqvl2@qd', 'abc kl', [0, 4], 'normal'],
    ['abc def\u000aghi jkl', 'qqwq@qvl@@d', 'abc def\u000akl', [1, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qq<Esc>qvl@q', 'abc def\u000aghi jkl', [0, 1], 'normal'],
    ['abc def\u000aghi jkl', 'vl@ad', 'c def\u000aghi jkl', [0, 0], 'normal'],
    ['abc def\u000aghi jkl', 'qqwqVj@q', 'abc def\u000aghi jkl', [1, 7], 'visual-line'],
    ['abc def\u000aghi jkl', 'qqwq<C-v>j@qd', 'abc \u000aghi ', [0, 3], 'normal'],
    // Mientras corre un registro, la `q` no graba, no cierra y no espera un registro (`reg_executing` de Vim).
    ['vqcd\u000aabc def', '"by$j0@b', 'vqcd\u000adbc def', [1, 1], 'insert'],
    ['vlq\u000aabc def', '"by$j0qa@bqd', 'vlq\u000ac def', [1, 0], 'normal'],
    ['vlq\u000aabc def', '"by$j0qa@bq@a', 'vlq\u000aabc def', [1, 2], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  it('la `q` que cierra en visual no queda en el registro, y la grabación termina', () => {
    const v = run('abc def', 'qavlq');
    expect(v.recording).toBeNull();
    expect(v.registers.a.text).toBe('vl');
    const w = run('abc def', 'vqbwq');
    expect(w.recording).toBeNull();
    expect(w.registers.b.text).toBe('w');
    // Sin registro todavía, la `q` espera la tecla siguiente.
    expect(run('abc def', 'vq').recording).toBeNull();
    expect(run('abc def', 'vqc').recording).toBe('c');
    expect(run('vqcd\u000aabc def', '"by$j0@b').recording).toBeNull();
    const r = run('vlq\u000aabc def', '"by$j0qa@bq');
    expect(r.recording).toBeNull();
    expect(r.registers.a.text).toBe('@b');
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('`q` en normal mientras corre un registro o con un prefijo', () => {
  // Mientras corre un registro (`@`), la `q` no graba, no cierra y no espera un registro (`reg_executing` de Vim): la
  // tecla siguiente es un comando. Con un registro o una cuenta delante (`"bq`, `2q`), la `q` cierra la grabación, y
  // ese prefijo queda en el registro (`normal_cmd_needs_more_chars` y `nv_record`).
  it.each<[string, string, string, Pos, string]>([
    ['qxx abcdef', '"byiww@b', 'qxx cdef', [0, 4], 'normal'],
    // `cx` no es un comando: falla y corta lo que queda de la macro.
    ['qcxq abcdef', '"byiww@b', 'qcxq abcdef', [0, 5], 'normal'],
    ['qax abcdef', '"byiww@bxq@a', 'qax axxq@abcdef', [0, 10], 'insert'],
    // Grabando por fuera, la `q` de adentro no cierra la grabación.
    ['qx abcdef', '"byiwwqa@bxq0@a', ' cdef', [0, 0], 'normal'],
    ['abcdef', 'qax"bqx@a', 'def', [0, 0], 'normal'],
    ['abcdef', 'qax2qx@a', 'def', [0, 0], 'normal'],
    ['abcdef', 'qax"b2qx@a', 'def', [0, 0], 'normal'],
    ['abcdef', 'qax"bqq', 'bcdef', [0, 0], 'normal'],
    // `"q` nombra el registro `q`, y la `q` siguiente cierra; `"_` también es un prefijo.
    ['abc def\u000aghi', 'qax"qqx', 'c def\u000aghi', [0, 0], 'normal'],
    ['abc def\u000aghi', 'qax"_qx@a', ' def\u000aghi', [0, 0], 'normal'],
    // Mientras corre un registro, la `q` con prefijo tampoco hace nada.
    ['2qx abc def', '"byiww@b', '2qx bc def', [0, 4], 'normal'],
    ['qqx abc def', '"byiwwqa@bq@a', 'qqx c def', [0, 4], 'normal'],
    // `@:` corre una línea de `:`: un `:normal` adentro sí graba y cierra, en normal y en visual.
    ['abcdef', ':norm qcxq<CR>@:', 'cdef', [0, 0], 'normal'],
    ['abcdef', ':norm qcxq<CR>2@:', 'def', [0, 0], 'normal'],
    ['abcdef', ':norm qcyq<CR>@:"cp', 'a@:bcdef', [0, 2], 'normal'],
    ['abcdef', 'qb:norm x<CR>q:norm qcxq<CR>@b@:', 'ef', [0, 0], 'normal'],
    ['abcdef', ':norm vqcdq<CR>@:"cp', 'cdef', [0, 0], 'normal'],
    // Con un registro de teclas que trae el `:normal`, la `q` no hace nada.
    [':norm qcxq\u000aabcdef', '"byyj@b', ':norm qcxq\u000aabcdef', [1, 0], 'normal'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  it('la `q` con prefijo cierra la grabación y el prefijo queda en el registro', () => {
    const v = run('abcdef', 'qax"bq');
    expect(v.recording).toBeNull();
    expect(v.registers.a.text).toBe('x"b');
    expect(run('abcdef', 'qax2q').registers.a.text).toBe('x2');
    // Lo que queda de la macro (`"b`) espera la tecla siguiente, como en Vim.
    expect(run('abcdef', 'qax"bqx@a').pendingKeys).toEqual(['"', 'b']);
    // Ya sin grabación, la `q` siguiente espera su registro.
    expect(run('abcdef', 'qax"bqq').pendingKeys).toEqual(['q']);
    const r = run('qx abcdef', '"byiwwqa@bxq');
    expect(r.recording).toBeNull();
    expect(r.registers.a.text).toBe('@bx');
    expect(run('qcxq abcdef', '"byiww@b').recording).toBeNull();
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('`<C-o>q` cierra la grabación sin guardar el `<C-o>`', () => {
  // Cerrada desde insertar con `<C-o>q`, Vim quita del registro el `<C-o>` además de la `q` (`get_recorded`, con
  // `restart_edit`). Con un prefijo (`<C-o>2q`, `<C-o>"bq`), lo último antes de la `q` es el prefijo, y el `<C-o>` queda.
  it.each<[string, string, string, Pos, string]>([
    ['abc def', 'qaix<C-o>qy<Esc>"ap', 'xyixabc def', [0, 3], 'normal'],
    ['abc def', 'qaix<C-o>qy<Esc>@a', 'xxyabc def', [0, 2], 'insert'],
    ['abc def', 'qaix<C-o>2qy<Esc>"ap', 'xyix\u000f2abc def', [0, 5], 'normal'],
    ['abc def', 'qaix<C-o>"bqy<Esc>"ap', 'xyix\u000f"babc def', [0, 6], 'normal'],
    ['abc def', 'qaRx<C-o>qy<Esc>"ap', 'xyRxc def', [0, 3], 'normal'],
    ['abc def', 'qai<C-o>qy<Esc>"ap', 'yiabc def', [0, 1], 'normal'],
    // Una grabación abierta con `<C-o>qa` también se cierra con `<C-o>q`, y el registro guarda solo lo de en medio.
    ['abc def', 'ix<C-o>qay<C-o>qz<Esc>"ap', 'xyzyabc def', [0, 3], 'normal'],
    ['abc def', 'qaAx<C-o>q<Esc>0@a', 'abc defxx', [0, 9], 'insert'],
    // Lo último antes de la `q` es la `v`: el `<C-o>` de antes queda.
    ['abc def', 'qaix<C-o>vqy<Esc>"ap', 'xix\u000fvabc def', [0, 4], 'normal'],
    ['abc def', 'qaix<C-o>q<C-o>"ap', 'xaixbc def', [0, 4], 'insert'],
    // Sin grabación, `<C-o>q` espera el registro, y lo que sigue se graba.
    ['abc def', 'qaix<Esc>i<C-o>q"ap', '"apxabc def', [0, 3], 'insert'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  it('el registro guarda lo grabado sin el `<C-o>` del cierre', () => {
    expect(run('abc def', 'qaix<C-o>q').registers.a.text).toBe('ix');
    expect(run('abc def', 'ix<C-o>qay<C-o>q').registers.a.text).toBe('y');
    expect(run('abc def', 'qaix<C-o>2q').registers.a.text).toBe('ix\u000f2');
    // Lo que queda de la macro (`y`) espera su movimiento, como en Vim.
    expect(run('abc def', 'ix<C-o>qay<C-o>qz<Esc>0@a').pendingKeys).toEqual(['y']);
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('un error en visual corta la macro', () => {
  // Un objeto de texto que no existe (`iZ`, `a;`) o que no encuentra nada (`i(` sin paréntesis), y un movimiento que no
  // puede moverse (`j` en la última línea, `l` al final), pitan sin salir del visual: `nv_object` y los movimientos llaman
  // a `clearopbeep`. Fuera de una macro, la tecla siguiente hace lo suyo sobre la misma selección; dentro, el pitido corta
  // lo que quedaba de la macro y la selección sigue. Un `<Esc>` después de `i` solo cancela y la macro sigue; `<C-c>` la
  // corta.
  it.each<[string, string, string, Pos, string]>([
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'viZd', 'bc def ghi\u000axyz uvw rst\u000amno pqr', [0, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'lviZd', 'ac def ghi\u000axyz uvw rst\u000amno pqr', [0, 1], 'normal'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqlviZd<Esc>xq@q', 'a def ghi\u000axyz uvw rst\u000amno pqr', [0, 2], 'visual'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqviZd<Esc>xqj0@q', 'c def ghi\u000axyz uvw rst\u000amno pqr', [1, 0], 'visual'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqvaZxqj0@q', 'bc def ghi\u000axyz uvw rst\u000amno pqr', [1, 0], 'visual'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqvi;d<Esc>qj0@q', 'bc def ghi\u000axyz uvw rst\u000amno pqr', [1, 0], 'visual'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqVaZdqj@q', 'xyz uvw rst\u000amno pqr', [1, 0], 'visual-line'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qq<C-v>jiZdqj0@q', 'bc def ghi\u000ayz uvw rst\u000amno pqr', [2, 0], 'visual-block'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqvi<C-c>xqj0@q', 'bc def ghi\u000axyz uvw rst\u000amno pqr', [1, 0], 'visual'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqvi<Esc>xqj0@q', 'bc def ghi\u000ayz uvw rst\u000amno pqr', [1, 0], 'normal'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qqvi(d<Esc>xqj0@q', 'c def ghi\u000axyz uvw rst\u000amno pqr', [1, 0], 'visual'],
    ['a (b c) "d e" [f]\u000axyz {u v} <w>', 'qqVa}xq@q', 'a (b c) "d e" [f]\u000axyz  <w>', [1, 4], 'visual-line'],
    ['a (b c) "d e" [f]\u000axyz {u v} <w>', 'qqlvatd<Esc>xqj0@q', 'ab c) "d e" [f]\u000axyz {u v} <w>', [1, 1], 'visual'],
    ['abc def ghi\u000axyz uvw rst\u000amno pqr', 'qq$vi"d<Esc>xqj0@q', 'abc def g\u000axyz uvw rst\u000amno pqr', [1, 10], 'visual'],
    ['abc def\u000axyz uvw', 'qqvjxq@q', 'yz uvw', [0, 0], 'visual'],
    ['abc def\u000axyz uvw', 'qqVjxq@q', '', [0, 0], 'visual-line'],
    ['abc def\u000axyz uvw', 'qqvkxq@q', 'bc def\u000axyz uvw', [0, 0], 'visual'],
    ['abc def\u000axyz uvw', 'qqv$lxqu@q', 'abc def\u000axyz uvw', [0, 7], 'visual'],
    ['abc def\u000axyz uvw', 'qqvhxq@q', 'bc def\u000axyz uvw', [0, 0], 'visual'],
    ['abc def\u000axyz uvw', 'qqvwwwwxqu@q', '', [0, 0], 'normal'],
    ['abc', 'qq<C-v>gjuq2@q', 'abc', [0, 0], 'visual-block'],
    ['abc def\u000axyz uvw', 'qqvfzxq@q', 'bc def\u000axyz uvw', [0, 0], 'visual'],
  ])('%j + %s', (text, keys, after, end, mode) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  // Un `iw` con más cuenta que palabras y un `i(` sobre un par vacío también fallan, con el cursor de partida.
  it('`v9iw` y `vi(` sobre `()` que fallan cortan la macro', () => {
    let v = run('abc def\u000axyz uvw', 'qqv9iwxqu@q', [1, 0]);
    expect([v.text, v.mode, v.cursor]).toEqual(['abc def\u000axyz uvw', 'visual', [1, 7]]);
    v = run('a () b\u000ac () d', 'qqf(vi(xqj0@q');
    expect([v.text, v.mode, v.cursor]).toEqual(['a ) b\u000ac () d', 'visual', [1, 2]]);
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('`w` y `W` desde el final del texto fallan', () => {
  // `fwd_word` falla si una de sus vueltas empieza en el último carácter del texto (o en la última línea vacía), y sin
  // operador `nv_wordcmd` llama a `clearopbeep`: el pitido corta lo que quedaba de la macro, en normal y en visual. El
  // cursor queda donde llegó, y una vuelta anterior que sí avanzó vale (`3W` desde la primera palabra llega al final y
  // falla). Fuera de una macro no cambia nada; con un operador (`dw`) no falla. El último carácter incluye sus marcas
  // combinantes, como en `utfc_ptr2len`.
  it.each<[string, string, Pos, string, string, Pos]>([
    ['abc def', 'qqwxqu@q', [0, 4], 'abc def', 'normal', [0, 6]],
    ['abc def', 'qqWxq@q', [0, 4], 'abc de', 'normal', [0, 5]],
    ['abc def', 'qq3Wxq@q', [0, 1], 'abc de', 'normal', [0, 5]],
    // `2w` que se sale del texto en la primera vuelta no falla: la segunda no llega a correr.
    ['abc def', 'qq2wiX<Esc>q@q', [0, 1], 'abc deXXf', 'normal', [0, 7]],
    ['abc def\u000axyz', 'qqwxq@q', [1, 1], 'abc def\u000axy', 'normal', [1, 1]],
    ['abc def', 'qqvwdq@q', [0, 4], 'abc ', 'visual', [0, 4]],
    ['abc def', 'qq<C-v>wxq@q', [0, 5], 'abc d', 'visual-block', [0, 5]],
    ['abc def', 'qqVWxq@q', [0, 5], '', 'visual-line', [0, 0]],
    ['abc def', ':normal wx<CR>', [0, 6], 'abc def', 'normal', [0, 6]],
    // El último carácter cuenta con sus marcas: desde el ❤ de ❤️, `w` falla y no deja el FE0F suelto.
    ['abc \u2764\ufe0f', ':normal wx<CR>', [0, 4], 'abc \u2764\ufe0f', 'normal', [0, 4]],
    ['abc \u2764\ufe0f', 'qq3Wdwq@q', [0, 5], 'abc ', 'normal', [0, 3]],
    // Controles: con un operador no falla, desde antes del final avanza, y fuera de una macro la `x` sigue.
    ['abc def', 'qqdwxq@q', [0, 4], 'a', 'normal', [0, 0]],
    ['abc def', 'qqwxq@q', [0, 1], 'abc e', 'normal', [0, 4]],
    ['abc def', 'wx', [0, 6], 'abc de', 'normal', [0, 5]],
    ['abc def', 'vwd', [0, 6], 'abc de', 'normal', [0, 5]],
  ])('%j + %s desde %j', (text, keys, start, after, mode, end) => {
    const v = run(text, keys, start);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });
});

// Lo esperado sale de `loop.py vim` (Vim 9.1), caso por caso (#207).
describe('una marca combinante va con el carácter de antes', () => {
  // Como `utfc_ptr2len` y `mb_head_off` de Vim: el FE0F de ❤️, el U+20E3 de 1️⃣ y un acento suelto (é escrita como e +
  // U+0301) no son un carácter aparte. El cursor nunca queda sobre ellos (`$` en `abc ❤️` queda sobre el ❤), `l`, `h`,
  // `e` y `b` los cruzan con su carácter, y `x`, `s`, `D`, `P`, `r` y `v…d` no los dejan sueltos. En insertar, `<Right>`
  // y `<Del>` también.
  const H = '\u2764\ufe0f';
  const E = 'e\u0301';
  const K = '1\ufe0f\u20e3';
  it.each<[string, string, string, string, Pos]>([
    [`abc ${H}`, '$', `abc ${H}`, 'normal', [0, 4]],
    [`abc ${H}`, '$x', 'abc ', 'normal', [0, 3]],
    [`abc ${H}`, '$hx', `abc${H}`, 'normal', [0, 3]],
    [`abc ${H}`, '$D', 'abc ', 'normal', [0, 3]],
    [`${H}${H} x`, 'l', `${H}${H} x`, 'normal', [0, 2]],
    [`${H}${H} x`, 'x', `${H} x`, 'normal', [0, 0]],
    [`${H}${H} x`, '2x', ' x', 'normal', [0, 0]],
    [`${E}xy`, 'x', 'xy', 'normal', [0, 0]],
    [`${E}xy`, 'l', `${E}xy`, 'normal', [0, 2]],
    [`${K}2`, 'l', `${K}2`, 'normal', [0, 3]],
    [`abc ${H}`, 'A<Esc>', `abc ${H}`, 'normal', [0, 4]],
    [`abc ${H}`, '$yl0P', `${H}abc ${H}`, 'normal', [0, 0]],
    [`abc ${H}`, '$vd', 'abc ', 'normal', [0, 3]],
    [`abc ${H}`, '$r-', 'abc -', 'normal', [0, 4]],
    [`ab ${E}`, '$s<Esc>', 'ab ', 'normal', [0, 2]],
    [`${H} ${H}`, 'e', `${H} ${H}`, 'normal', [0, 3]],
    [`${H} ${H}`, '$b', `${H} ${H}`, 'normal', [0, 0]],
    [`a${H}b`, 've', `a${H}b`, 'visual', [0, 1]],
    // `r` cuenta caracteres: en visual pone uno por cada uno, y con una cuenta mayor que lo que queda falla.
    [`${K}2 ${K}`, 'v$r-', '----', 'normal', [0, 0]],
    [H, '2r-', H, 'normal', [0, 0]],
    [`${E}x`, 'i<Right>Z<Esc>', `${E}Zx`, 'normal', [0, 2]],
    [`${E}x`, 'i<Del><Esc>', 'x', 'normal', [0, 0]],
    // Controles: sin marcas no cambia nada.
    ['abc', '$x', 'ab', 'normal', [0, 1]],
    ['abc', 'lx', 'ac', 'normal', [0, 1]],
  ])('%j + %s', (text, keys, after, mode, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, mode, end]);
  });

  // Y no ocupa columna en la pantalla: `j`, `|` y el borde de un bloque no caen sobre ella.
  it.each<[string, string, Pos, string, Pos]>([
    [`abcdef\u000ax${H} b`, 'j', [0, 2], `abcdef\u000ax${H} b`, [1, 3]],
    [`${H}${H} x`, '2|', [0, 0], `${H}${H} x`, [0, 2]],
    [`${E}xy`, '2|', [0, 0], `${E}xy`, [0, 2]],
    [`abcdef\u000ax${H} b`, '<C-v>jd', [0, 2], `abdef\u000ax${H}b`, [0, 2]],
    [`x${H} b\u000aabcd`, '<C-v>Ay<Esc>', [0, 1], `x${H}y b\u000aabcd`, [0, 1]],
    [`x${H} b\u000aabcd`, '<C-v>jAy<Esc>', [0, 1], `x${H}y b\u000aabycd`, [0, 1]],
    [`x${H} b\u000aabcd`, '<C-v>jcy<Esc>', [0, 1], 'xy b\u000aaycd', [0, 1]],
  ])('%j + %s desde %j', (text, keys, start, after, end) => {
    const v = run(text, keys, start);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

// Lo esperado sale de `loop.py vim --set backspace=indent,eol,start` (Vim 9.1), caso por caso (#207).
describe('al escribir, una marca combinante también va con su carácter', () => {
  // En modo reemplazar, una letra pisa el carácter entero con sus marcas, y Backspace lo devuelve entero. Al insertar,
  // Backspace, `<C-w>` y `<Left>` retroceden un carácter con sus marcas, como `ins_bs` de Vim sin `delcombine`: no
  // dejan suelto el FE0F de ❤️ ni el acento de una é escrita como e + U+0301.
  const H = '\u2764\ufe0f';
  const E = 'e\u0301';
  const K = '1\ufe0f\u20e3';
  it.each<[string, string, string, Pos]>([
    // Reemplazar.
    [`abc ${H}`, '$Rz<Esc>', 'abc z', [0, 4]],
    [`${H}${H} x`, 'Rzz<Esc>', 'zz x', [0, 1]],
    [`${H}${H} x`, 'Rzzz<Esc>', 'zzzx', [0, 2]],
    [`${E}xy`, 'Rz<Esc>', 'zxy', [0, 0]],
    [`${K}2`, 'Rzz<Esc>', 'zz', [0, 1]],
    [`${H}${H} x`, '2Rz<Esc>', 'zz x', [0, 1]],
    [`${H}${H} x`, 'Rz<Esc>.', `z${H} x`, [0, 0]],
    [`${H}${H} x`, 'Rzz<BS><Esc>', `z${H} x`, [0, 0]],
    [`${E}xy`, 'Rzzzzz<BS><BS><BS><Esc>', 'zzy', [0, 1]],
    [`${H}a${H}b`, 'R<BS><BS>z<Esc>', `za${H}b`, [0, 0]],
    [`a${E}b`, '$R<BS><Esc>', `a${E}b`, [0, 0]],
    [`x${H}y`, '$R<Left>z<Esc>', 'xzy', [0, 1]],
    [`a${E}b`, 'lRzz<Left><BS>y<Esc>', 'ayz', [0, 1]],
    // Insertar.
    [`abc ${H}`, 'A<BS><Esc>', 'abc ', [0, 3]],
    [`abc ${H}`, 'A<C-h><Esc>', 'abc ', [0, 3]],
    [`${K}2`, 'A<BS><BS><Esc>', '', [0, 0]],
    [`x${H}y`, '$i<BS><Esc>', 'xy', [0, 0]],
    [`ab${E}`, 'AZ<BS><BS><Esc>', 'ab', [0, 1]],
    [`${E}xy`, 'A<C-w><Esc>', '', [0, 0]],
    [`${E}${E} ${E}`, 'A<C-w><C-w><Esc>', '', [0, 0]],
    [`abc ${H}`, 'A<C-w><Esc>', 'abc ', [0, 3]],
    [`abc ${H}`, 'A<Left>Z<Esc>', `abc Z${H}`, [0, 4]],
    [`${K}2`, '$i<Left>Z<Esc>', `Z${K}2`, [0, 0]],
    [`ab${E}`, 'A<Left><BS><Esc>', `a${E}`, [0, 0]],
    // Controles: sin marcas no cambia nada.
    ['abcd', '$Rz<Esc>', 'abcz', [0, 3]],
    ['abcd', 'A<BS><Esc>', 'abc', [0, 2]],
    ['ab cd', 'A<C-w><Esc>', 'ab ', [0, 2]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('salir tras un Enter con sangría automática, comparado con Vim 9.1 (#207)', () => {
  // `stop_insert` de Vim: si lo último fue un Enter que sangró la línea y el cursor quedó sobre su último carácter, de
  // un solo byte, lo pasa al final antes de que Esc retroceda, y el cursor queda sobre ese carácter. Con un carácter de
  // más bytes (é, un emoji) no llega al final y retrocede como siempre; tras una flecha o al escribir algo, tampoco.
  // Comparado con `ai` y sin `et`: los casos con tab copian la sangría tal cual, como el motor.
  it.each<[string, string, string, Pos]>([
    // Reemplazar.
    ['  ab', '$R<CR><Esc>', '  a\n  b', [1, 2]],
    ['\tq', '$R<CR><Esc>', '\t\n\tq', [1, 1]],
    ['  ab', '$Rq<Left><CR><Esc>', '  a\n  q', [1, 2]],
    ['  ab', '$2R<CR><Esc>', '  a\n\n  b', [2, 2]],
    ['  ab\n  cd\nef', 'lRQ<Del><CR><Esc>', ' Q\n b\n  cd\nef', [1, 1]],
    ['xy z\n\tq', 'jlRQ<Left><CR><Down><Down><Esc>', 'xy z\n\t\n\tQ', [2, 1]],
    // Insertar.
    ['  ab', '$i<CR><Esc>', '  a\n  b', [1, 2]],
    ['  a b', '$i<CR><C-c>', '  a \n  b', [1, 2]],
    ['  ab', '$3i<CR><Esc>', '  a\n\n\n  b', [3, 2]],
    ['  ab', '$i<CR><BS><CR><Esc>', '  a\n \n b', [2, 1]],
    // `.` y `i` siguen desde ahí.
    ['  ab', '$i<CR><Esc>.', '  a\n  \n  b', [2, 2]],
    [' ab\ncd', '$R<CR><Esc>.', ' a\n \n b\ncd', [2, 1]],
    ['  ab', '$i<CR><Esc>i<Esc>', '  a\n  b', [1, 1]],
    // `r<CR>` sale igual (`nv_replace` escribe el Enter con `edit()`), y `gi` vuelve al final.
    ['  ab', '$hr<CR>', '  \n  b', [1, 2]],
    ['  abc', '$hr<CR>.', '  a\n  \n', [2, 0]],
    ['  abc', '$hr<CR>gi<Esc>', '  a\n  c', [1, 2]],
    ['  a😀', '$hr<CR>', '  \n  😀', [1, 1]],
    ['  abc', '$hhr<CR>', '  \n  bc', [1, 1]],
    // Controles: el último carácter de más de un byte, otro después, una flecha o algo escrito.
    ['  a\u00e9', '$i<CR><Esc>', '  a\n  \u00e9', [1, 1]],
    ['  a😀', '$i<CR><Esc>', '  a\n  😀', [1, 1]],
    ['  abc', '$hR<CR><Esc>', '  a\n  bc', [1, 1]],
    ['  abc', '$hi<CR><Esc>', '  a\n  bc', [1, 1]],
    ['  ab', '$i<CR><Left><Right><Esc>', '  a\n  b', [1, 1]],
    ['  ab', '$i<CR>x<BS><Esc>', '  a\n  b', [1, 1]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('Backspace en reemplazar tras un Enter con sangría, comparado con Vim 9.1 (#207)', () => {
  // Vim apaga `did_ai` al final de `ins_bs` solo si el cursor quedó en la columna 0 o 1, también en reemplazar: con una
  // sangría de 3 o más, un Backspace deja viva la sangría automática y Esc sale como tras el Enter (`stop_insert`), y
  // otro Enter la borra si la línea quedó en blanco. Comparado con `ai`, `backspace=indent,eol,start` y sin `et`.
  it.each<[string, string, string, Pos]>([
    ['   ab', '$R<CR><BS><Esc>', '   a\n  b', [1, 2]],
    ['    ab', '$R<CR><BS><Esc>', '    a\n   b', [1, 3]],
    ['    ab', '$R<CR><BS><BS><Esc>', '    a\n  b', [1, 2]],
    ['   abc', '$R<CR><BS><Esc>', '   ab\n  c', [1, 2]],
    ['    ab', '$R<CR><BS><C-c>', '    a\n   b', [1, 3]],
    ['   ab', '$R<CR><BS><Esc>gi<Esc>', '   a\n  b', [1, 2]],
    ['     ab', '$R<CR><BS><Esc>.', '     a\n    \n   b', [2, 3]],
    ['    ab', '$R<CR><CR><BS><Esc>', '    a\n\n   b', [2, 3]],
    // Otro Enter borra la sangría que quedó sola en la línea.
    ['   ab', '$R<CR><BS><CR><Esc>', '   a\n\n  b', [2, 2]],
    ['   ab', 'lll2R<CR><BS><Esc>', '   \n\n ab', [2, 0]],
    // Controles: el cursor llega a la columna 1, algo escrito, una flecha, é, `<C-w>` e insertar, que ya coincidían.
    ['  ab', '$R<CR><BS><Esc>', '  a\n b', [1, 0]],
    ['   ab', '$R<CR><BS><BS><Esc>', '   a\n b', [1, 0]],
    ['   ab', '$R<CR>x<BS><BS><Esc>', '   a\n  b', [1, 1]],
    ['   ab', '$R<CR><BS><Left><Esc>', '   a\n  b', [1, 0]],
    ['   a\u00e9', '$R<CR><BS><Esc>', '   a\n  \u00e9', [1, 1]],
    ['    ab', '$R<CR><C-w><Esc>', '    a\nb', [1, 0]],
    ['   ab', '$i<CR><BS><Esc>', '   a\n  b', [1, 2]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('la columna deseada tras borrar con Esc una sangría automática que quedó sola, comparada con Vim 9.1 (#207)', () => {
  // `ins_esc` de Vim: si `stop_insert` movió el cursor al borrar la sangría, no vuelve a tomar la columna deseada, y `j`
  // o `k` van a la columna en que estaba el cursor antes de Esc, no a la 0. Comparado con `ai`, `et`, `sw=4` y
  // `backspace=indent,eol,start`.
  it.each<[string, string, string, Pos]>([
    ['    ab\n    cd', '$Rz<CR><Esc>j', '    az\n\n    cd', [2, 4]],
    ['    ab\n    cd', '$az<CR><BS><Esc>j', '    abz\n\n    cd', [2, 3]],
    ['    ab\n    cd', 'A<CR><Esc>k', '    ab\n\n    cd', [0, 4]],
    ['    ab\n    cdef', 'o<Esc>j', '    ab\n\n    cdef', [2, 4]],
    ['  ab\n      cd', 'O<Esc>j', '\n  ab\n      cd', [1, 2]],
    ['    ab\n    cd', 'A<CR><CR><Esc>j', '    ab\n\n\n    cd', [3, 4]],
    ['    ab\n    cd', 'A<CR><C-c>j', '    ab\n\n    cd', [2, 4]],
    ['      ab\n  c\n      de', 'cc<Esc>jj', '\n  c\n      de', [2, 6]],
    ['    ab\n    cd\n    ef', '2o<Esc>jj', '    ab\n\n\n    cd\n    ef', [4, 4]],
    ['     ab\n         cd', 'A<CR><C-t><Esc>j', '     ab\n\n         cd', [2, 8]],
    // Controles: algo escrito, una flecha, `<C-o>`, una sangría con texto y un Backspace que llega a la columna 0.
    ['    ab\n    cd', 'A<CR>x<Esc>j', '    ab\n    x\n    cd', [2, 4]],
    ['    ab\n    cd', 'A<CR><Left><Esc>j', '    ab\n    \n    cd', [2, 2]],
    ['    ab\n    cd', 'A<CR><C-o>j<Esc>', '    ab\n\n    cd', [2, 3]],
    ['    ab\n  cdef', '$i<CR><Esc>j', '    a\n    b\n  cdef', [2, 4]],
    ['  ab\n  cd', 'A<CR><BS><BS><Esc>j', '  ab\n\n  cd', [2, 0]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('la cuenta de `o` y `O` repite con un Enter donde quedó el cursor, comparada con Vim 9.1 (#207)', () => {
  // `start_redo_ins` de Vim no abre otra línea abajo para repetir `o` u `O`: mete un salto de línea donde quedó el cursor
  // y vuelve a escribir lo mismo. Tras `<Del>`, que une la línea siguiente, el Enter parte la línea unida. Comparado con
  // `ai`, `et`, `sw=4` y `backspace=indent,eol,start`.
  it.each<[string, string, string, Pos]>([
    ['    ab\n    cd\n  efghij', '2o<CR><Del><Esc>', '    ab\n\n    \n\n    d\n  efghij', [4, 3]],
    ['    ab\n    cd\n  efghij', '2o<Del><Esc>', '    ab\n    \n    d\n  efghij', [2, 3]],
    ['    ab\n    cd', '3o<Del><Esc>', '    ab\n    \n    \n    ', [3, 3]],
    ['    ab\n    cd', '2O<Del><Esc>', '    \n    b\n    cd', [1, 3]],
    ['ab\ncd', '2oz<Del><Esc>', 'ab\nz\nzd', [2, 0]],
    ['    ab\n    cd', '2o<CR><Del>x<Esc>', '    ab\n\n    x\n\n    xd', [4, 4]],
    ['    ab\n    cd', '2o<Del><Esc>.', '    ab\n    \n    d\n    \n    ', [4, 3]],
    ['    ab\n    cd', '2o<Del><Esc>gi!<Esc>', '    ab\n    \n    !d', [2, 4]],
    // Controles: deshacer, la última selección, algo escrito, `O` con Enter, nada escrito y `o` sin cuenta.
    ['    ab\n    cd', '2o<Del><Esc>u', '    ab\n    cd', [0, 0]],
    ['foo bar\n  baz qux\n', 'vj<Esc>gg2Ox<Esc>gv<Esc>', 'x\nx\nfoo bar\n  baz qux\n', [3, 0]],
    ['    ab\n    cd', '2ox<Esc>', '    ab\n    x\n    x\n    cd', [2, 4]],
    ['    ab\n    cd', '2Ox<CR>y<Esc>', '    x\n    y\n    x\n    y\n    ab\n    cd', [3, 4]],
    ['    ab\n    cd', '2o<Esc>', '    ab\n\n\n    cd', [2, 0]],
    ['    ab\n    cd', 'o<Del><Esc>', '    ab\n        cd', [1, 3]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('lo escrito tras `o` u `O` empieza en la columna 0, comparado con Vim 9.1 (#207)', () => {
  // `edit()` de Vim, con `startln`, deja `Insstart` en la columna 0 de la línea abierta, no después de la sangría: ahí
  // vuelve `` `[ `` al salir, y ahí paran `<C-w>` y `<C-u>`, que un segundo toque borra la sangría entera. Comparado con
  // `ai`, `et`, `sw=4` y `backspace=indent,eol,start`.
  it.each<[string, string, string, Pos]>([
    ['  ab\n  cd', 'oxy<Esc>`[', '  ab\n  xy\n  cd', [1, 0]],
    ['    ab\ncd\n  ef', 'Oxy<Esc>`[', '    xy\n    ab\ncd\n  ef', [0, 0]],
    ['  ab\n  cd', 'oxy<Esc>j.`[', '  ab\n  xy\n  cd\n  xy', [3, 0]],
    ['  ab\n  cd', 'o  z<Esc>`[x', '  ab\n   z\n  cd', [1, 0]],
    ['  ab\n  cd', 'o  z<C-w><C-w><Esc>', '  ab\n\n  cd', [1, 0]],
    ['  ab\n  cd', 'O  z<C-u><C-u><Esc>', '\n  ab\n  cd', [0, 0]],
    ['  ab\n  cd', 'o  z<Left><C-w><Esc>', '  ab\nz\n  cd', [1, 0]],
    ['    abc\n x', '2o  z<C-u><C-u><Esc>', '    abc\n\n\n x', [2, 0]],
    ['  ab\n  cd', 'o  z<C-w><C-w><Esc>.', '  ab\n\n\n  cd', [2, 0]],
    // Controles: sin sangría, un Enter de `A` (no empieza la línea), una flecha (empieza de nuevo en el cursor), un solo
    // `<C-w>` (para donde empezó lo escrito) y `` `] ``.
    ['ab\ncd', 'oxy<Esc>`[', 'ab\nxy\ncd', [1, 0]],
    ['  ab\n  cd', 'A<CR>xy<Esc>`[', '  ab\n  xy\n  cd', [0, 3]],
    ['  ab\n  cd', 'ox<Left>y<Esc>`[', '  ab\n  yx\n  cd', [1, 2]],
    ['  ab\n  cd', 'o  z<C-w><Esc>', '  ab\n    \n  cd', [1, 3]],
    ['  ab\n  cd', 'oxy<Esc>`]', '  ab\n  xy\n  cd', [1, 3]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('un Enter y los borrados que unen líneas al insertar corren la última selección, comparado con Vim 9.1 (#207)', () => {
  // Enter parte la línea con `open_line`: las filas de abajo bajan una, también las de `gv` (`mark_adjust`). Backspace,
  // `<C-w>` y `<C-u>` en la columna 0 y `<Del>` al final unen dos líneas con `do_join`: lo de la fila de abajo sube a la
  // de arriba, corrido tanto como ella medía. Comparado con `ai`, `et`, `sw=4` y `backspace=indent,eol,start`.
  it.each<[string, string, string, Pos]>([
    ['a\nb\nc\nd\ne', 'jvj<Esc>ggoa<CR>b<Esc>gv<Esc>', 'a\na\nb\nb\nc\nd\ne', [4, 0]],
    ['a\nb\nc\nd\ne', 'jvj<Esc>ggA<CR><Esc>gv<Esc>', 'a\n\nb\nc\nd\ne', [3, 0]],
    ['a\nb\nc\nd\ne', "jvj<Esc>ggA<CR><Esc>'<", 'a\n\nb\nc\nd\ne', [2, 0]],
    ['a\nb\nc\nd\ne', "jjVj<Esc>ggA<CR><CR><Esc>:'<,'>d<CR>", 'a\n\n\nb\ne', [4, 0]],
    ['  ab\n  cd\n  ef', 'jvj<Esc>ggRx<CR><Esc>gv<Esc>', '  x\n  b\n  cd\n  ef', [3, 0]],
    ['a\nb\nc\nd\ne', 'jjvj<Esc>gg$Rx<CR><BS><Esc>gv<Esc>', 'x\nb\nc\nd\ne', [3, 0]],
    ['a\nb\nc\nd\ne', 'jjvj<Esc>ggRx<CR><BS><BS><Esc>gv<Esc>', 'a\nb\nc\nd\ne', [3, 0]],
    ['a\nb\nc\nd\ne', 'jjjvj<Esc>gg3A<CR><Esc>gv<Esc>', 'a\n\n\n\nb\nc\nd\ne', [7, 0]],
    ['a\nb\nc\nd\ne', 'jjjvj<Esc>ggA<CR><Esc>.gv<Esc>', 'a\n\n\nb\nc\nd\ne', [6, 0]],
    ['abcd\nefgh\nij', 'jlvl<Esc>ggA<Del><Esc>gv<Esc>', 'abcdefgh\nij', [0, 6]],
    ['abcd\nefgh\nij', 'jlvl<Esc>ggA<Del><Esc>gvo<Esc>', 'abcdefgh\nij', [0, 5]],
    ['a\nb\nc\nd\ne', 'jjvj<Esc>ggjI<BS><Esc>gv<Esc>', 'ab\nc\nd\ne', [2, 0]],
    ['a\nb\nc\nd\ne', 'jjvj<Esc>ggjI<C-u><Esc>gvo<Esc>', 'ab\nc\nd\ne', [1, 0]],
    ['a\nb\nc\nd\ne', 'jjvj<Esc>ggjI<C-w><Esc>`>', 'ab\nc\nd\ne', [2, 0]],
    // Controles: deshacer, la selección arriba de lo abierto (con la cuenta de `o`), la fila partida (no se corre), la
    // fila que recibe la unión (tampoco), Enter y Backspace que se anulan, y un Enter abajo de todo.
    ['a\nb\nc\nd\ne', 'jvj<Esc>ggA<CR><Esc>ugv<Esc>', 'a\nb\nc\nd\ne', [2, 0]],
    ['a\nb\nc\nd\ne', 'vj<Esc>2o<CR><Esc>gv<Esc>', 'a\nb\n\n\n\n\nc\nd\ne', [1, 0]],
    ['abcd\nefgh\nij', 'lvl<Esc>0a<CR><Esc>gv<Esc>', 'a\nbcd\nefgh\nij', [0, 0]],
    ['abcd\nefgh\nij', 'jlvl<Esc>jI<BS><Esc>gv<Esc>', 'abcd\nefghij', [1, 2]],
    ['a\nb\nc\nd\ne', 'jjjvj<Esc>ggA<CR><BS><Esc>gv<Esc>', 'a\nb\nc\nd\ne', [4, 0]],
    ['a\nb\nc\nd\ne', 'jvj<Esc>Gox<CR><Esc>gv<Esc>', 'a\nb\nc\nd\ne\nx\n', [2, 0]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('r<CR> en normal corre la última selección como un Enter, comparado con Vim 9.1 (#207)', () => {
  // `nv_replace` borra los caracteres y mete un Enter por `edit()`, que parte la línea con `open_line`: las filas de
  // abajo de la partida bajan una, también las de `gv` (`mark_adjust`). Lo que estaba en la fila partida se queda en
  // ella. Comparado con `ai`, `et`, `sw=4` y `backspace=indent,eol,start`.
  it.each<[string, string, string, Pos]>([
    ['a\nb\nc\nd\ne', 'jjvj<Esc>ggr<CR>gv<Esc>', '\n\nb\nc\nd\ne', [4, 0]],
    ['a\nb\nc\nd\ne', 'jjvj<Esc>ggr<CR>gvo<Esc>', '\n\nb\nc\nd\ne', [3, 0]],
    ['a\nb\nc\nd\ne', "jjVj<Esc>ggr<CR>:'<,'>d<CR>", '\n\nb\ne', [3, 0]],
    ['abcd\nefgh\nij\nkl', 'jjvj<Esc>ggl2r<CR>gv<Esc>', 'a\nd\nefgh\nij\nkl', [4, 0]],
    ['abcd\nefgh\nij\nkl', 'jlvj<Esc>k2lr<CR>gv<Esc>', 'abcd\nefg\n\nij\nkl', [3, 1]],
    ['é b\ncd\n😀x\nyz\nw', 'jlvl<Esc>gg3r<CR>gv<Esc>', '\n\ncd\n😀x\nyz\nw', [2, 1]],
    ['a\nb\nc\nd\ne', "jjvj<Esc>ggr<CR>.'>", '\n\nb\nc\nd\ne', [4, 0]],
    ['  ab cd\n  ef\n  gh\nij', "jjvj<Esc>ggqar<CR>q@a'<", '  \n \n b cd\n  ef\n  gh\nij', [4, 2]],
    ['a\nb\nc\nd\ne', 'j<C-v>jl<Esc>ggr<CR>u<C-r>gvd', '\n\n\n\nd\ne', [2, 0]],
    // Controles: `r<C-j>` con la selección en la fila partida, deshacer, la selección antes del cursor en la misma fila
    // (también donde la línea queda corta), una cuenta que no alcanza y la selección arriba de lo partido.
    ['abcd\nefgh\nij\nkl', 'jlvj<Esc>kr<C-j>gvo<Esc>', 'abcd\ne\ngh\nij\nkl', [1, 0]],
    ['a\nb\nc\nd\ne', 'jjvj<Esc>ggr<CR>ugv<Esc>', 'a\nb\nc\nd\ne', [3, 0]],
    ['abcd\nefgh\nij\nkl', 'jlvl<Esc>lr<CR>gv<Esc>', 'abcd\nefg\n\nij\nkl', [1, 2]],
    ['abcd\nefgh\nij\nkl', 'lvl<Esc>02lr<CR>gv<Esc>', 'ab\nd\nefgh\nij\nkl', [0, 1]],
    ['abcd\nefgh\nij\nkl', 'jjvj<Esc>gg9r<CR>gv<Esc>', 'abcd\nefgh\nij\nkl', [3, 0]],
    ['a\nb\nc\nd\ne', 'vj<Esc>Gr<CR>gv<Esc>', 'a\nb\nc\nd\n\n', [1, 0]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('la columna deseada tras `r<CR>` sin nada después, comparada con Vim 9.1 (#207)', () => {
  // `nv_replace` mete el Enter por `edit()`: la línea nueva toma la sangría de `autoindent`, que se borra al salir si no
  // queda nada después, y el cursor pasa a la columna 0. Como tras `A<CR><Esc>` (`ins_esc`), la columna deseada queda
  // donde terminaba esa sangría: `j` y `k` vuelven ahí. Comparado con `ai`, `et`, `sw=4` y `backspace=indent,eol,start`.
  it.each<[string, string, string, Pos]>([
    ['    abc def\nxxxxxxxxxx', '$r<CR>k', '    abc de\n\nxxxxxxxxxx', [0, 4]],
    ['    abc def\nxxxxxxxxxx', '$r<CR>j', '    abc de\n\nxxxxxxxxxx', [2, 4]],
    ['    abc def\nxxxxxxxxxx', '$r<C-j>k', '    abc de\n\nxxxxxxxxxx', [0, 4]],
    ['    abc def\nxxxxxxxxxx', '$h2r<CR>k', '    abc d\n\nxxxxxxxxxx', [0, 4]],
    ['    abc def\nxxxxxxxxxx', '$r<CR>.k', '    abc de\n\nxxxxxxxxxx', [0, 4]],
    ['    abc def\nxxxxxxxxxx', '$r<CR><Up>', '    abc de\n\nxxxxxxxxxx', [0, 4]],
    ['    abc def\nxxxxxxxxxx', '$r<CR>gj', '    abc de\n\nxxxxxxxxxx', [2, 4]],
    ['    abc def\nxxxxxxxxxx', '$r<CR>lk', '    abc de\n\nxxxxxxxxxx', [0, 4]],
    // La línea de arriba queda solo con la sangría: `k` cae en su último espacio.
    ['    a\n', '^r<CR>k', '    \n\n', [0, 3]],
    ['  ab\nxxxxxxxx', '$h2r<CR><Down>', '  \n\nxxxxxxxx', [2, 2]],
    // Los espacios que siguen tampoco cuentan como algo después; la columna es la de la pantalla (un emoji ocupa dos).
    ['  abc   \nxxxxxxxx', '$2hr<C-j>k', '  abc\n\nxxxxxxxx', [0, 2]],
    ['      é😀 x\nxxxxxxxxxxxx', '$r<CR>j', '      é😀 \n\nxxxxxxxxxxxx', [2, 6]],
    // Controles: algo después, sin sangría, una línea partida con texto a los dos lados y deshacer.
    ['    abc def\nxxxxxxxxxx', '$hr<CR>k', '    abc d\n    f\nxxxxxxxxxx', [0, 4]],
    ['abc def\nxxxxxxxxxx', '$r<CR>j', 'abc de\n\nxxxxxxxxxx', [2, 0]],
    ['    abc def\nxxxxxxxxxx', 'wr<CR>k', '    \n    bc def\nxxxxxxxxxx', [0, 3]],
    ['    abc def\nxxxxxxxxxx', '$r<CR>uk', '    abc def\nxxxxxxxxxx', [0, 10]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('las órdenes que fallan reponen la columna deseada, comparadas con Vim 9.1 (#207)', () => {
  // `nv_bck_word`, `nv_wordcmd`, `normal_search` (`n`, `N`), `nv_gomark` (`'`, `` ` ``) y `u_undoline` (`U`) piden
  // `w_set_curswant` antes de intentar: aunque fallen, `j` y `k` buscan después la columna del cursor y no la de antes
  // (tras `$`, el final de la línea). `h`, `l`, `f` y `u` ya se comportaban así; quedan como controles.
  it.each<[string, string, Pos, string, Pos]>([
    ['x\n        abc', '$bj', [0, 0], 'x\n        abc', [1, 0]],
    ['x\n        abc', '$Bj', [0, 0], 'x\n        abc', [1, 0]],
    ['x\n        abc', '$gej', [0, 0], 'x\n        abc', [1, 0]],
    ['x\n        abc', '$3gEj', [0, 0], 'x\n        abc', [1, 0]],
    ['x\n        abc', '$dbj', [0, 0], 'x\n        abc', [1, 0]],
    ['xxxxxxxxx\nabc def', '$wk', [1, 0], 'xxxxxxxxx\nabc def', [0, 6]],
    ['xxxxxxxxx\nabc def', '$9wk', [1, 0], 'xxxxxxxxx\nabc def', [0, 6]],
    ['xxxxxxxxx\nabc def', '$ek', [1, 0], 'xxxxxxxxx\nabc def', [0, 6]],
    ['xxxxxxxxx\nabc def', '$Wk', [1, 0], 'xxxxxxxxx\nabc def', [0, 6]],
    ['xxxxxxxxx\nabc def', '$Ek', [1, 0], 'xxxxxxxxx\nabc def', [0, 6]],
    ['abc\nxxxxxxxxx', '$nj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$Nj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '/zz<CR>$nj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$dnj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', "$'mj", [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$`mj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', "$y'mj", [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$Uj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    // Las búsquedas que no encuentran, también con operador o en una macro, y las oraciones y párrafos con cuenta de más.
    ['abc\nxxxxxxxxx', '$/zz<CR>j', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$?zz<CR>j', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$d/zz<CR>j', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', 'qq$/zz<CR>q@qj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$9{j', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$d9{j', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$9(j', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['abc\nxxxxxxxxx', '$y9(j', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['xxxxxxxxx\nabc def', '$9}k', [1, 0], 'xxxxxxxxx\nabc def', [0, 6]],
    ['xxxxxxxxx\nabc def', '$9)k', [1, 0], 'xxxxxxxxx\nabc def', [0, 6]],
    // En visual, `$` deja el cursor sobre el salto de línea: esa es la columna que queda.
    ['abc\nxxxxxxxxx', 'v$nj<Esc>', [0, 0], 'abc\nxxxxxxxxx', [1, 3]],
    ['abc\nxxxxxxxxx', "v$'mj<Esc>", [0, 0], 'abc\nxxxxxxxxx', [1, 3]],
    ['abc\nxxxxxxxxx', 'v$/zz<CR>j<Esc>', [0, 0], 'abc\nxxxxxxxxx', [1, 3]],
    ['abc\nxxxxxxxxx', '$v9{j<Esc>', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    // Controles: los que ya seguían a Vim.
    ['abc\nxxxxxxxxx', '$lj', [0, 0], 'abc\nxxxxxxxxx', [1, 8]],
    ['abc\nxxxxxxxxx', '$fzj', [0, 0], 'abc\nxxxxxxxxx', [1, 8]],
    ['abc\nxxxxxxxxx', '$uj', [0, 0], 'abc\nxxxxxxxxx', [1, 2]],
    ['x\n        abc', 'v$bj<Esc>', [0, 0], 'x\n        abc', [1, 0]],
  ])('%j + %s', (text, keys, start, after, end) => {
    const v = run(text, keys, start);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });

  // `U` sin línea que devolver tras `r<CR>` o `A<CR><Esc>`: la columna deseada deja de ser la de la sangría borrada.
  it.each<[string, string, string, Pos]>([
    ['    abc def\nxxxxxxxxxx', '$r<CR>Uk', '    abc de\n\nxxxxxxxxxx', [0, 0]],
    ['    abc def\nxxxxxxxxxx', '$r<CR>Uj', '    abc de\n\nxxxxxxxxxx', [2, 0]],
    ['    abc def\nxxxxxxxxxx', 'A<CR><Esc>Uk', '    abc def\n\nxxxxxxxxxx', [0, 0]],
  ])('%j + %s, con autoindent', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });
});

describe('`<Del>` en normal y en visual, comparado con Vim 9.1 (#207)', () => {
  // `nv_abbrev` lo vuelve `x`: en normal, con la cuenta pero sin el registro (`"a<Del>` borra al registro sin nombre);
  // en visual, con su registro. Mientras se escribe una cuenta, borra su última cifra (el bucle de `normal_cmd`).
  it.each<[string, string, string, Pos]>([
    ['abcd\nxyz', '<Del>', 'bcd\nxyz', [0, 0]],
    ['abcd\nxyz', '$<Del>', 'abc\nxyz', [0, 2]],
    ['abcd\nxyz', '$<Del>j', 'abc\nxyz', [1, 2]],
    ['abcd\nxyz', '$<Del>.', 'ab\nxyz', [0, 1]],
    ['abcd\nxyz', 'l<Del>u', 'abcd\nxyz', [0, 1]],
    ['abcd\nxyz', 'l<Del>P', 'abcd\nxyz', [0, 1]],
    ['abcd\nxyz', 'qa<Del>q@a', 'cd\nxyz', [0, 0]],
    ['😀b', '<Del>', 'b', [0, 0]],
    ['', '<Del>', '', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '<Del>4.', 'fgh ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '0<Del>', 'bcdefgh ijk lmn opq\nxyz', [0, 0]],
    // El registro no cuenta: lo borrado va al registro sin nombre, y `"a` queda vacío.
    ['abcd\nxyz', '"a<Del>"ap', 'bcd\nxyz', [0, 0]],
    ['abcd\nxyz', '"a<Del>p', 'bacd\nxyz', [0, 1]],
    ['abcd\nxyz', '"_<Del>p', 'bacd\nxyz', [0, 1]],
    ['abcd\nxyz', 'xl"_<Del>p', 'bdc\nxyz', [0, 2]],
    ['abcdefgh ijk lmn opq\nxyz', '3"a<Del>"ap', 'defgh ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '3"a<Del>p', 'dabcefgh ijk lmn opq\nxyz', [0, 3]],
    ['abcdefgh ijk lmn opq\nxyz', '"a<Del>."ap', 'cdefgh ijk lmn opq\nxyz', [0, 0]],
    // Con una cuenta a medias, borra su última cifra.
    ['abcd\nxyz', 'l3<Del>', 'abcd\nxyz', [0, 1]],
    ['abcd\nxyz', 'l23<Del>x', 'ad\nxyz', [0, 1]],
    ['abcd\nxyz', '3<Del><Del>', 'bcd\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '10<Del>x', 'bcdefgh ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', 'x3<Del>.', 'cdefgh ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '$2<Del>', 'abcdefgh ijk lmn opq\nxyz', [0, 19]],
    ['abcdefgh ijk lmn opq\nxyz', '3x2<Del>', 'defgh ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', 'd3<Del>w', 'ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', 'd23<Del>w', 'lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '"a3<Del>x"ap', 'bacdefgh ijk lmn opq\nxyz', [0, 1]],
    ['abcdefgh ijk lmn opq\nxyz', '3"a2<Del>x', 'defgh ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '2"a3<Del>x', 'cdefgh ijk lmn opq\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', '"a3<Del><Del>"ap', 'bcdefgh ijk lmn opq\nxyz', [0, 0]],
    // Bordes: un registro que es una cifra (`"3`) no es una cuenta, y desde insertar con `<C-o>` vale igual.
    ['abcd\nxyz', '"3<Del>p', 'bacd\nxyz', [0, 1]],
    ['abcd\nxyz', '"3<Del>"3p', 'bcd\nxyz', [0, 0]],
    ['abcd\nxyz', 'i<C-o><Del><Esc>', 'bcd\nxyz', [0, 0]],
    ['abcd\nxyz', 'i<C-o>2<Del>x<Esc>', 'bcd\nxyz', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', 'A<C-o>2<Del><Del>q<Esc>', 'abcdefgh ijk lmn opq\nxyz', [0, 19]],
    // Con seis cifras o más, la cuenta se recorta a 9999, pero `<Del>` igual borra la última cifra.
    ['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\nxyz', 'l123456<Del><Esc>', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\nxyz', [0, 1]],
    ['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\nxyz', 'v123456<Del><Esc>', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\nxyz', [0, 0]],
    ['abcd\nxyz', 'dv2<Del>l', 'cd\nxyz', [0, 0]],
    // Con un operador esperando su movimiento, lo cancela (controles: ya era así).
    ['abcd\nxyz', 'd<Del>', 'abcd\nxyz', [0, 0]],
    ['abcd\nxyz', 'd<Del>x', 'bcd\nxyz', [0, 0]],
    ['abcd\nxyz', 'y<Del>', 'abcd\nxyz', [0, 0]],
    // En visual: borra lo seleccionado, con su registro.
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'vl<Del>p', 'cabdefgh ijk lmn opq\nxyz\nmno', [0, 2]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'vl"a<Del>"ap', 'cabdefgh ijk lmn opq\nxyz\nmno', [0, 2]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'vl"_<Del>p', 'cdefgh ijk lmn opq\nxyz\nmno', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'vl<Del>.', 'efgh ijk lmn opq\nxyz\nmno', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'vl<Del>u', 'abcdefgh ijk lmn opq\nxyz\nmno', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'Vj<Del>', 'mno', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', '<C-v>jl<Del>', 'cdefgh ijk lmn opq\nz\nmno', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'v$<Del>', 'xyz\nmno', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz\nmno', 'vj<Del>', 'yz\nmno', [0, 0]],
    ['abcdefgh ijk lmn opq\nxyz', 'vl23<Del>x', 'cdefgh ijk lmn opq\nxyz', [0, 0]],
  ])('%j + %s', (text, keys, after, end) => {
    const v = run(text, keys);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });

  it('una cuenta a medias en visual pierde su cifra y la selección sigue', () => {
    const v = run('abcdefgh ijk lmn opq\nxyz', 'vl3<Del>');
    expect([v.text, v.mode, v.cursor]).toEqual(['abcdefgh ijk lmn opq\nxyz', 'visual', [0, 1]]);
  });
});

describe('[(, [{, ]) y ]}: el paréntesis o la llave sin pareja, como Vim 9.1 (#207)', () => {
  // Todos salen de `loop.py vim` (Vim 9.1 con `ai et sw=4`). Antes el motor no los tenía: `[` y `]` no hacían nada, y
  // la tecla que seguía se tomaba sola (`(`, `{`, `)` y `}` movían por oraciones y párrafos).
  it.each<[string, string, Pos, string, Pos]>([
    // Uno, con cuenta, y la cuenta que se pasa: vale el último que encontró.
    ['f(a, (b), c)', 'fb[(', [0, 0], 'f(a, (b), c)', [0, 5]],
    ['f(a, (b), c)', 'fb2[(', [0, 0], 'f(a, (b), c)', [0, 1]],
    ['a(b(c(d)e)f)g', 'fd9[(x', [0, 0], 'ab(c(d)e)f)g', [0, 1]],
    ['a(b(c(d)e)f)g', 'fd9])x', [0, 0], 'a(b(c(d)e)fg', [0, 11]],
    ['(a) (b)', 'fb[(', [0, 0], '(a) (b)', [0, 4]],
    // Lo que está en el cursor no cuenta; sin ninguno, falla y no se mueve.
    ['g { a(1);\n  b(2); }', '[{xj', [0, 2], 'g  a(1);\n  b(2); }', [1, 2]],
    ['g { a(1);\n  b(2); }', '[{x', [0, 1], 'g{ a(1);\n  b(2); }', [0, 1]],
    // Entre comillas no cuenta, ni escapado con `\`.
    ['s("(", x)', 'fx[(', [0, 0], 's("(", x)', [0, 1]],
    ['p(\\( q ) r)', 'fq[(', [0, 0], 'p(\\( q ) r)', [0, 1]],
    ['p(\\( q ) r)', 'fq])', [0, 0], 'p(\\( q ) r)', [0, 7]],
    // Pasa a otras líneas, y deja la columna deseada donde llega.
    ['f(\n  abcdefgh)\nxxxxxxxxxxxxxx', '[(j', [1, 9], 'f(\n  abcdefgh)\nxxxxxxxxxxxxxx', [1, 1]],
    ['f(\n  abcdefgh)\nxxxxxxxxxxxxxx', '])k', [1, 4], 'f(\n  abcdefgh)\nxxxxxxxxxxxxxx', [0, 1]],
    // Con operador es exclusivo, y en la columna 0 pasa a ser por líneas (`:h exclusive-linewise`).
    ['f(a, (b), c)', 'fbd[(.', [0, 0], 'fb), c)', [0, 1]],
    ['f(a, (b), c)', 'fb[(d[(', [0, 0], 'f(b), c)', [0, 1]],
    ['f(a, (b), c)', 'fb"ad])"1p', [0, 0], 'f(a, (), c)', [0, 6]],
    ['f(a,\n  b)', 'jfbd[(', [0, 0], 'fb)', [0, 1]],
    ['{\n  a\n}', 'jd[{', [0, 0], '  a\n}', [0, 2]],
    ['{\n  a\n}', 'jd]}', [0, 0], '{\n}', [1, 0]],
    ['x(\n  a\n)', 'jd])', [0, 0], 'x(\n)', [1, 0]],
    ['{\n  a\n}', 'jc]}Z<Esc>', [0, 0], '{\n  Z\n}', [1, 2]],
    ['a("x(" (b) ")" c)', 'dv[(', [0, 2], 'ax(" (b) ")" c)', [0, 1]],
    // En visual mueve el cursor de la selección.
    ['f(a,\n  b)', 'jfbv[(d', [0, 0], 'f)', [0, 1]],
    ['a("x(" (b) ")" c)', '<C-v>[{d', [0, 1], 'a"x(" (b) ")" c)', [0, 1]],
    ['f(x, \\\n  "(", y)', 'V[{d', [1, 5], 'f(x, \\', [0, 0]],
    // En una macro, el que falla la corta; también desde `:normal` y con `<C-o>` en insertar.
    ['a(b) c(d) e(f)', 'qq])xq3@q', [0, 2], 'a(b c(d) e(f)', [0, 3]],
    ['a("x(" (b) ")" c)', ':norm [(x<CR>', [0, 8], 'a("x(" b) ")" c)', [0, 7]],
    ['a("x(" (b) ")" c)', 'i<C-o>[(Y<Esc>', [0, 1], 'aY("x(" (b) ")" c)', [0, 1]],
    // Controles (ya salían bien): es un salto y `` `` `` vuelve; sin ninguno que buscar, la tecla que sigue se toma igual.
    ['g { a(1);\n  b(2); }', ']}``', [0, 6], 'g { a(1);\n  b(2); }', [0, 6]],
    ['f(a, (b), c)', '[(', [0, 0], 'f(a, (b), c)', [0, 0]],
    ['abc\n(x)', '[(x', [0, 0], 'bc\n(x)', [0, 0]],
  ])('%j + %s', (text, keys, cursor, after, end) => {
    const v = run(text, keys, cursor);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });

  it('`[` y `]` esperan la tecla siguiente, y otra que no es de las cuatro no hace nada', () => {
    expect(parseNormal(['['])).toBe('incomplete');
    expect(parseNormal(['d', ']'])).toBe('incomplete');
    expect(parseNormal(['[', ')'])).toBe('invalid');
    expect(parseNormal(['2', 'd', ']', '}'])).toMatchObject({ count: 2, op: 'd', motion: ']}' });
    const v = run('a(b)', 'l[x');
    expect([v.text, v.cursor]).toEqual(['a(b)', [0, 1]]);
  });
});

describe('[[, ]], [] y ][: la sección anterior o siguiente, como Vim 9.1 (#207)', () => {
  // Todos salen de `loop.py vim`. Antes el motor no los tenía: `[` y `]` esperaban otra tecla y no hacían nada.
  const C = 'int a;\nvoid f()\n{\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n  end';
  it.each<[string, string, Pos, string, Pos]>([
    // `]]` y `[[` van a la línea que empieza con `{`; `][` y `[]`, a la que empieza con `}`. Con cuenta, salta tantas.
    [C, ']]', [0, 2], C, [2, 0]],
    [C, '2]]', [0, 2], C, [7, 0]],
    [C, '][', [0, 2], C, [4, 0]],
    [C, '2][', [0, 2], C, [9, 0]],
    [C, '[[', [10, 3], C, [7, 0]],
    [C, '2[[', [10, 3], C, [2, 0]],
    [C, '[]', [10, 3], C, [9, 0]],
    // Sin otra, el último paso llega al borde (sin operador, al primer carácter que no es blanco); si falta más de uno,
    // falla y no se mueve. En la última línea no falla.
    [C, '3]]', [0, 2], C, [10, 2]],
    [C, '4]]', [0, 2], C, [0, 2]],
    [C, '3[]', [10, 3], C, [0, 0]],
    [C, '4[[', [10, 3], C, [10, 3]],
    [C, ']]', [10, 1], C, [10, 2]],
    // También paran en una macro de nroff de 'sections' (`.SH`, `.H` sola, `.nh`, `.sh`…) y en un salto de página.
    ['a\n  b\n.SH x\nc\n.H\nd\n.Hx\n\fe\nf', ']]', [0, 0], 'a\n  b\n.SH x\nc\n.H\nd\n.Hx\n\fe\nf', [2, 0]],
    ['a\n  b\n.SH x\nc\n.H\nd\n.Hx\n\fe\nf', '2]]', [0, 0], 'a\n  b\n.SH x\nc\n.H\nd\n.Hx\n\fe\nf', [4, 0]],
    ['a\n  b\n.SH x\nc\n.H\nd\n.Hx\n\fe\nf', '3]]', [0, 0], 'a\n  b\n.SH x\nc\n.H\nd\n.Hx\n\fe\nf', [7, 0]],
    ['a\n.sh\n.PP\n.nh\n}x', '2][', [0, 0], 'a\n.sh\n.PP\n.nh\n}x', [3, 0]],
    // Con operador es exclusivo y para en la columna 0; `d]]` (y solo él) también para debajo de un `}`.
    [C, 'd]]', [0, 2], 'in\n{\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n  end', [0, 1]],
    [C, 'd2]]', [0, 2], 'in\n\nvoid g()\n{\n  y();\n}\n  end', [0, 1]],
    [C, 'd]]', [3, 2], 'int a;\nvoid f()\n{\n\nvoid g()\n{\n  y();\n}\n  end', [3, 0]],
    [C, 'd][', [0, 2], 'in\n}\n\nvoid g()\n{\n  y();\n}\n  end', [0, 1]],
    [C, 'd2][', [0, 0], '}\n  end', [0, 0]],
    [C, 'd][', [8, 4], 'int a;\nvoid f()\n{\n  x();\n}\n\nvoid g()\n{\n  y(\n}\n  end', [8, 3]],
    [C, 'd[[', [8, 4], 'int a;\nvoid f()\n{\n  x();\n}\n\nvoid g()\n);\n}\n  end', [7, 0]],
    [C, 'd[]', [8, 4], 'int a;\nvoid f()\n{\n  x();\n);\n}\n  end', [4, 0]],
    [C, '3d]]', [0, 0], '{\n  y();\n}\n  end', [0, 0]],
    // Si llega a la última línea, con operador incluye su último carácter.
    [C, 'd]]', [8, 0], 'int a;\nvoid f()\n{\n  x();\n}\n\nvoid g()\n{', [7, 0]],
    [C, 'd]]', [9, 0], 'int a;\nvoid f()\n{\n  x();\n}\n\nvoid g()\n{\n  y();', [8, 2]],
    [C, 'd]]', [10, 1], 'int a;\nvoid f()\n{\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n ', [10, 0]],
    ['ab\n{', 'd]]', [0, 1], 'a', [0, 0]],
    ['a\n{\nb\n}', 'd]]', [2, 0], 'a\n{\n}', [2, 0]],
    ['a\n{\nb\n}', 'c]]X<Esc>', [2, 0], 'a\n{\nX\n}', [2, 0]],
    [C, 'c]]Z<Esc>', [0, 2], 'inZ\n{\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n  end', [0, 2]],
    [C, 'y[[P', [3, 4], 'int a;\nvoid f()\n{\n  x({\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n  end', [2, 0]],
    [C, 'gU]]', [0, 0], 'INT A;\nVOID F()\n{\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n  end', [0, 0]],
    [C, 'dv]]', [1, 0], 'int a;\n\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n  end', [1, 0]],
    [C, 'dV][', [3, 0], 'int a;\nvoid f()\n{\n\nvoid g()\n{\n  y();\n}\n  end', [3, 0]],
    // En visual mueve el cursor de la selección.
    [C, 'v][d', [1, 2], 'int a;\nvo\n\nvoid g()\n{\n  y();\n}\n  end', [1, 1]],
    [C, 'Vjd]]', [0, 0], '{\n  x();\n}\n\nvoid g()\n{\n  y();\n}\n  end', [5, 0]],
    // Es un salto, y pone la columna deseada donde llega.
    [C, ']]``', [3, 3], C, [3, 3]],
    [C, "]]''", [3, 3], C, [3, 2]],
    [C, '[[jj', [8, 4], C, [9, 0]],
    // En una macro, con `:normal` y con `<C-o>` en insertar; el que falla corta lo que sigue.
    [C, 'qq]]xq@q@q', [0, 2], 'int a;\nvoid f()\n\n  x();\n}\n\nvoid g()\n\n  y();\n}\n  nd', [10, 2]],
    [C, ':norm 9]]x<CR>', [0, 2], C, [0, 2]],
    [C, 'i<C-o>]]Y<Esc>', [3, 2], 'int a;\nvoid f()\n{\n  x();\n}\n\nvoid g()\nY{\n  y();\n}\n  end', [7, 0]],
  ])('%j + %s', (text, keys, cursor, after, end) => {
    const v = run(text, keys, cursor);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });

  // `^` tampoco saltaba un salto de página ni un espacio duro (`\S` de JavaScript); Vim solo salta espacios y tabs.
  it.each<[string, string, Pos, string, Pos]>([
    ['a\n\fe', 'j^', [0, 0], 'a\n\fe', [1, 0]],
    ['a\n\u00a0 e', 'j^', [0, 0], 'a\n\u00a0 e', [1, 0]],
    ['a\n\f e', '+', [0, 0], 'a\n\f e', [1, 0]],
    ['\f e\nb', 'ddP', [0, 0], '\f e\nb', [0, 0]],
    // La regla de `:h exclusive-linewise` tampoco: Vim mira si antes del inicio hay solo espacios y tabs (`inindent`).
    ['\u00a0 ab\n{\nc', 'd]]', [0, 1], '\u00a0\n{\nc', [0, 0]],
    ['\u00a0 ab\n\nc', 'd}', [0, 1], '\u00a0\n\nc', [0, 0]],
    ['\f ab\n{\nc', 'd]]', [0, 1], '\f\n{\nc', [0, 0]],
    ['\u3000ab\n{\nc', 'd]]', [0, 1], '\u3000\n{\nc', [0, 0]],
  ])('%j + %s', (text, keys, cursor, after, end) => {
    const v = run(text, keys, cursor);
    expect([v.text, v.mode, v.cursor]).toEqual([after, 'normal', end]);
  });

  it('`[[`, `]]`, `[]` y `][` se leen como un movimiento', () => {
    expect(parseNormal(['2', 'd', ']', ']'])).toMatchObject({ count: 2, op: 'd', motion: ']]' });
    expect(parseNormal(['[', ']'])).toMatchObject({ motion: '[]' });
    expect(parseNormal([']', '['])).toMatchObject({ motion: '][' });
  });
});

describe('`]p`, `[p`, `]P` y `[P`: pegar con la sangría de la línea del cursor, como Vim 9.1 (#207)', () => {
  // Sacados de Vim 9.1 con `loop.py vim --casos` y `set et sw=4`.
  const TEXT = 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin';
  const cases: [string, Pos, string, Pos][] = [
    ['yyj]p', [0, 4], 'foo(a, (b) c) {\n  uno dos\n  foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [2, 2]],
    ['yyj[p', [0, 4], 'foo(a, (b) c) {\n  foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 2]],
    ['yyj]P', [0, 4], 'foo(a, (b) c) {\n  foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 2]],
    ['yyj[P', [0, 4], 'foo(a, (b) c) {\n  foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 2]],
    ['ddj]p', [1, 2], 'foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno dos\nuno, dos; unouno\nfin', [3, 0]],
    ['yykk]p', [2, 5], 'foo(a, (b) c) {\nif (x) { uno(uno); }\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 0]],
    ['yj3j]p', [1, 0], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nuno dos\n  if (x) { uno(uno); }\nfin', [5, 0]],
    ['yjk]p', [1, 0], 'foo(a, (b) c) {\nuno dos\n  if (x) { uno(uno); }\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 0]],
    ['yj2]p', [1, 3], 'foo(a, (b) c) {\n  uno dos\n  uno dos\n    if (x) { uno(uno); }\n  uno dos\n    if (x) { uno(uno); }\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [2, 2]],
    ['yjj]p.', [0, 0], 'foo(a, (b) c) {\n  uno dos\n  foo(a, (b) c) {\n  foo(a, (b) c) {\n    uno dos\n    uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [3, 2]],
    ['yjj]pu', [0, 0], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 0]],
    ['ywj]p', [1, 2], 'foo(a, (b) c) {\n  uno dos\n   uno  if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [2, 6]],
    ['ywj[p', [1, 2], 'foo(a, (b) c) {\n  uno dos\n  uno   if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [2, 5]],
    ['vjyG]p', [1, 4], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfo dos\niin', [5, 1]],
    ['"ayyj"a]p', [2, 6], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nif (x) { uno(uno); }\nuno, dos; unouno\nfin', [4, 0]],
    ['"_]px', [1, 2], 'foo(a, (b) c) {\n  no dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 2]],
    // Sobre una selección, y con un registro vacío.
    ['dd"a]p.', [1, 2], 'foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 4]],
    ['dd":]p.', [1, 2], 'foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 4]],
    ['dd"_]p.', [1, 2], 'foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 4]],
    ['dd"/]p.', [1, 2], 'foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 4]],
    ['dd"a[p.', [1, 2], 'foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 4]],
    ['dd":[p.', [1, 2], 'foo(a, (b) c) {\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 4]],
    ['yyVj[Pgvd', [4, 2], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}', [3, 0]],
    ['VjyVG[p`]x', [5, 1], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfi', [5, 1]],
    ['yy<C-v>j$[p`[x', [4, 9], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno\nno, dos; unouno\nfin', [5, 0]],
    ['yiwjggVG[p', [3, 0], '}', [0, 0]],
    ['yiwgg<C-v>jl[P`]x', [3, 0], 'o(a, (b) c) {\n}uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [0, 0]],
    ['iab<Esc>yygg<C-v>j$[p', [1, 6], 'uno abdos\n\n\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [0, 0]],
    ['ddjve[Pgvd', [3, 0], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\nuno, dos; unouno\n\n\n', [5, 0]],
    ['v$yjVj]px', [3, 0], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\n\n', [4, 0]],
    ['vjyjV[p`]x', [5, 1], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\n', [5, 0]],
    ['iab<Esc>yykVj]P.', [3, 0], 'foo(a, (b) c) {\n  uno dos\nfin', [2, 0]],
    ['yiw$v[p`]x', [2, 7], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); \n}\nuno, dos; unouno\nfin', [2, 22]],
    ['iab<Esc>yyGv"_]p', [4, 0], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nabuno, dos; unouno\nin', [5, 0]],
    ['dd$v$"_]pj', [5, 2], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unoun', [4, 14]],
    ['yjv"_]pgvd', [0, 7], 'foo(a, ) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [0, 7]],
    ['dd<C-v>j$]p.', [1, 4], 'foo(a, (b) c) {\n \n}\n \nu\nfin', [3, 0]],
    ['vjhyw<C-v>j[P$j', [4, 2], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nunoo, dos; unouno\nfi dos; unouno\nfin', [5, 13]],
    ['v$y$vG$"_]p.', [2, 4], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno);', [2, 21]],
    ['<C-v>jlyk<C-v>jl"_]p`[x', [4, 3], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n\ndos; unouno\nfin', [3, 0]],
    ['iab<Esc>yyG]PP', [1, 0], 'foo(a, (b) c) {\nab  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nab  uno dos\nab  uno dos\nfin', [5, 0]],
    ['yjw]p.', [3, 0], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\n}\n}\nuno, dos; unouno\nuno, dos; unouno\nfin', [6, 0]],
    ['yyk[p.', [2, 23], 'foo(a, (b) c) {\n  if (x) { uno(uno); }\n  if (x) { uno(uno); }\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [1, 2]],
    ['"ayyw[Px', [1, 6], 'foo(a, (b) c) {\n  uno dos\n    no dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfin', [2, 4]],
    ['ddk[P', [5, 0], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\nfin\n}\nuno, dos; unouno', [3, 0]],
    ['yiw$]p$j', [5, 2], 'foo(a, (b) c) {\n  uno dos\n    if (x) { uno(uno); }\n}\nuno, dos; unouno\nfinfin', [5, 5]],
  ];

  it.each(cases)('%s desde %j', (keys, at, text, cursor) => {
    const v = run(TEXT, keys, at);
    expect([v.text, v.cursor, v.mode]).toEqual([text, cursor, 'normal']);
  });
});

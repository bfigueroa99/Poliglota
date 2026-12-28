import { describe, expect, it } from 'vitest';
import { Vim } from './engine';
import { compilePattern } from './pattern';

// Lo esperado es lo que deja Vim 9.1 con las mismas teclas (#207).
const CODE = 'foo(bar) foo.bar\naab abab a+b\nx[1] = y^2';
const TEXT = 'año Ñandú 😀 é1\nfoo_bar 12:34 0xFF\naaa bbb';
const CASES = 'let uno = 1;\nLET Dos = "dos";\n\tif (a | b) {x}';

describe('los patrones de `/`, `:s` y `:g`, comparados con Vim 9.1 (#207)', () => {
  it.each<[string, string, string, [number, number]]>([
    [':%s/\\v(a+)b/<\\1>/g<CR>', CODE, 'foo(bar) foo.bar\n<aa> <a><a> a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\vfoo|bar/X/g<CR>', CODE, 'X(X) X.X\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/\\v<a\\w{2}>/X/<CR>', CODE, 'foo(bar) foo.bar\nX abab a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\v\\+/X/<CR>', CODE, 'foo(bar) foo.bar\naab abab aXb\nx[1] = y^2', [1, 0]],
    [':%s/\\M.\\.b/X/g<CR>', CODE, CODE, [0, 0]],
    [':%s/\\V[1]/X/<CR>', CODE, 'foo(bar) foo.bar\naab abab a+b\nxX = y^2', [2, 0]],
    [':%s/\\Vo.b/X/<CR>', CODE, 'foo(bar) foXar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/\\V^2/X/<CR>', CODE, 'foo(bar) foo.bar\naab abab a+b\nx[1] = yX', [2, 0]],
    [':%s/\\V\\^x/X/<CR>', CODE, 'foo(bar) foo.bar\naab abab a+b\nX[1] = y^2', [2, 0]],
    [':%s/\\vo\\(b\\V)/X/<CR>', CODE, CODE, [0, 0]],
    ['/\\vy^2<CR>x', CODE, 'oo(bar) foo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
  ])('los niveles de magia: `\\v`, `\\m`, `\\M` y `\\V`: %s', (keys, text, expected, cursor) => {
    const v = new Vim(text, [0, 0]);
    v.type(keys);
    expect([v.text, v.cursor]).toEqual([expected, cursor]);
  });

  it.each<[string, string, string, [number, number]]>([
    [':%s/a\\{2}/X/<CR>', CODE, 'foo(bar) foo.bar\nXb abab a+b\nx[1] = y^2', [1, 0]],
    [':%s/a\\{1,\\}b/X/g<CR>', CODE, 'foo(bar) foo.bar\nX XX a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\(ab\\)\\{2}/X/<CR>', CODE, 'foo(bar) foo.bar\naab X a+b\nx[1] = y^2', [1, 0]],
    [':%s/a\\{-1,}b\\=/X/g<CR>', CODE, 'foo(bXr) foo.bXr\nXX XX X+b\nx[1] = y^2', [1, 0]],
    [':%s/f.\\{-}o/X/g<CR>', CODE, 'Xo(bar) Xo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/o\\{,1}(/X/<CR>', CODE, 'foXbar) foo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/a\\+\\*/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/*/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/^*/X/<CR>', CODE, CODE, [0, 0]],
  ])('las cuentas: `\\+`, `\\=`, `\\{n,m}` y `\\{-}`: %s', (keys, text, expected, cursor) => {
    const v = new Vim(text, [0, 0]);
    v.type(keys);
    expect([v.text, v.cursor]).toEqual([expected, cursor]);
  });

  it.each<[string, string, string, [number, number]]>([
    [':%s/\\h\\w*/X/g<CR>', TEXT, 'XñX ÑXú 😀 é1\nX 12:34 0X\nX X', [2, 0]],
    [':%s/\\l\\+/X/<CR>', TEXT, 'Xño Ñandú 😀 é1\nX_bar 12:34 0xFF\nX bbb', [2, 0]],
    [':%s/\\U\\+/X/<CR>', TEXT, 'X\nXFF\nX', [2, 0]],
    [':%s/\\k\\+/X/g<CR>', TEXT, 'X X X X\nX X:X X\nX X', [2, 0]],
    [':%s/\\x\\{4}\\|0x\\x\\+/X/<CR>', TEXT, 'año Ñandú 😀 é1\nfoo_bar 12:34 X\naaa bbb', [1, 0]],
    [':%s/[[:digit:]_]\\+/X/g<CR>', TEXT, 'año Ñandú 😀 éX\nfooXbar X:X XxFF\naaa bbb', [1, 0]],
    [':%s/[^a-z]\\+/X/g<CR>', TEXT, 'aXoXandX\nfooXbarXxX\naaaXbbb', [2, 0]],
    [':%s/[]]/X/<CR>', CODE, 'foo(bar) foo.bar\naab abab a+b\nx[1X = y^2', [2, 0]],
    [':%s/[^]o]/X/<CR>', CODE, 'Xoo(bar) foo.bar\nXab abab a+b\nX[1] = y^2', [2, 0]],
    [':%s/x[/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/[a\\-(]\\+/X/g<CR>', CODE, 'fooXbXr) foo.bXr\nXb XbXb X+b\nx[1] = y^2', [1, 0]],
    [':%s/\\%xe9/X/<CR>', TEXT, 'año Ñandú 😀 X1\nfoo_bar 12:34 0xFF\naaa bbb', [0, 0]],
    [':%s/\\%d98/X/<CR>', TEXT, 'año Ñandú 😀 é1\nfoo_Xar 12:34 0xFF\naaa Xbb', [2, 0]],
    [':%s/fo\\%[o.b]/X/g<CR>', CODE, 'Xar) Xar\naab abab a+b\nx[1] = y^2', [0, 0]],
  ])('las clases de letras y `[]`: %s', (keys, text, expected, cursor) => {
    const v = new Vim(text, [0, 0]);
    v.type(keys);
    expect([v.text, v.cursor]).toEqual([expected, cursor]);
  });

  it.each<[string, string, string, [number, number]]>([
    [':%s/\\clet/X/<CR>', CASES, 'X uno = 1;\nX Dos = "dos";\n\tif (a | b) {x}', [1, 0]],
    [':%s/dos\\c/X/g<CR>', CASES, 'let uno = 1;\nLET X = "X";\n\tif (a | b) {x}', [1, 0]],
    [':%s/\\Clet/X/i<CR>', CASES, 'X uno = 1;\nLET Dos = "dos";\n\tif (a | b) {x}', [0, 0]],
    [':%s/\\c\\u/X/g<CR>', CASES, 'let uno = 1;\nXXX Xos = "dos";\n\tif (a | b) {x}', [1, 0]],
    [':%s/\\c[l-t]/X/g<CR>', CASES, 'XeX uXX = 1;\nXEX DXX = "dXX";\n\tif (a | b) {x}', [1, 0]],
    [':%s/\\cñ/X/g<CR>', TEXT, 'aXo Xandú 😀 é1\nfoo_bar 12:34 0xFF\naaa bbb', [0, 0]],
    [':%s/\\v\\c(o)s "\\1/X/<CR>', CASES, CASES, [0, 0]],
  ])('mayúsculas: `\\c` y `\\C`: %s', (keys, text, expected, cursor) => {
    const v = new Vim(text, [0, 0]);
    v.type(keys);
    expect([v.text, v.cursor]).toEqual([expected, cursor]);
  });

  it.each<[string, string, string, [number, number]]>([
    [':%s/foo\\zsbar\\|foo.\\zs/X/<CR>', CODE, 'foo(Xbar) foo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/foo\\ze(/X/<CR>', CODE, 'X(bar) foo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/a\\zsb\\zea/X/g<CR>', CODE, 'foo(bar) foo.bar\naab aXab a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\v(\\zsb\\ze)@<=a/X/g<CR>', CODE, 'foo(bXr) foo.bXr\naab abXb a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\v(a\\ze)@<=b/X/g<CR>', CODE, 'foo(bar) foo.bar\naaX aXaX a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\va(\\zsb)@=/X/g<CR>', CODE, 'foo(bar) foo.bar\naXb XbXb a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\va(b\\ze)@=/X/g<CR>', CODE, 'foo(bar) foo.bar\naX XX a+b\nx[1] = y^2', [1, 0]],
    ['/\\(\\zsa\\ze\\)\\@<=b<CR>x', CODE, 'foo(bar) foo.bar\naa abab a+b\nx[1] = y^2', [1, 2]],
    [':%s/\\(foo\\)\\@<=./X/g<CR>', CODE, 'fooXbar) fooXbar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/\\(foo\\)\\@<!b/X/g<CR>', CODE, 'foo(Xar) foo.Xar\naaX aXaX a+X\nx[1] = y^2', [1, 0]],
    [':%s/foo\\(\\.\\)\\@=/X/<CR>', CODE, 'foo(bar) X.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/foo\\(\\.\\)\\@!/X/<CR>', CODE, 'X(bar) foo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
    [':%s/.*b\\&.*a/X/<CR>', CODE, 'Xr\nX+b\nx[1] = y^2', [1, 0]],
    [':%s/\\%(a\\)\\(b\\)/<\\1>/g<CR>', CODE, 'foo(bar) foo.bar\na<b> <b><b> a+b\nx[1] = y^2', [1, 0]],
    ['d/o\\zsb<CR>x', CODE, 'oo(bar) foo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
    ['/a\\zsb<CR>x', CODE, 'foo(bar) foo.bar\naa abab a+b\nx[1] = y^2', [1, 2]],
  ])('`\\zs`, `\\ze` y lo que mira alrededor: %s', (keys, text, expected, cursor) => {
    const v = new Vim(text, [0, 0]);
    v.type(keys);
    expect([v.text, v.cursor]).toEqual([expected, cursor]);
  });

  it.each<[string, string, string, [number, number]]>([
    [':%s/\\(.\\)\\1/<\\1>/g<CR>', CODE, 'f<o>(bar) f<o>.bar\n<a>b abab a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\v(a)(b)\\1\\2/X/<CR>', CODE, 'foo(bar) foo.bar\naab X a+b\nx[1] = y^2', [1, 0]],
    [':%s/\\(a/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/a\\)/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/\\1/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/a**/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/\\v+/X/<CR>', CODE, CODE, [0, 0]],
    [':%s/fo\\y\\|\\(bar\\)/X/<CR>', CODE, 'foo(X) foo.bar\naab abab a+b\nx[1] = y^2', [0, 0]],
  ])('una referencia a un grupo y lo que no vale: %s', (keys, text, expected, cursor) => {
    const v = new Vim(text, [0, 0]);
    v.type(keys);
    expect([v.text, v.cursor]).toEqual([expected, cursor]);
  });

  it.each<[string, string, string, [number, number]]>([
    ['/$<CR>n<CR>x', TEXT, 'año Ñandú 😀 é1\nfoo_bar 12:34 0xFF\naa bbb', [2, 0]],
    ['/x*$<CR>n<CR>x', TEXT, 'año Ñandú 😀 é1\nfoo_bar 12:34 0xFF\naa bbb', [2, 0]],
    ['/.\\@!<CR>x', TEXT, 'año Ñandú 😀 é\nfoo_bar 12:34 0xFF\naaa bbb', [0, 13]],
    ['/.*<CR>n<CR>x', CODE, 'foo(bar) foo.bar\naab abab a+b\n[1] = y^2', [2, 0]],
  ])('lo vacío: el final de cada línea y los emojis: %s', (keys, text, expected, cursor) => {
    const v = new Vim(text, [0, 0]);
    v.type(keys);
    expect([v.text, v.cursor]).toEqual([expected, cursor]);
  });
});

describe('compilePattern', () => {
  it('lo inválido da null', () => {
    for (const bad of ['\\(a', 'a\\)', '\\1', 'a\\{x}', '\\v+', '\\%^a']) expect(compilePattern(bad), bad).toBeNull();
  });

  it('dice si puede pasar de línea, y ahí `^`, `$` y lo negado no cruzan solos (#207)', () => {
    const find = (pattern: string, text: string) => compilePattern(pattern)!.regex.exec(text)?.[0];
    expect(['a$', '\\s', 'a\\nb', '\\_s', '\\_[ab]'].map((p) => compilePattern(p)!.joined)).toEqual([false, false, true, true, true]);
    expect(find('[^a]\\+\\n', 'ab\ncd\n')).toBe('b\n');
    expect(find('\\D\\+\\n^c', 'ab\ncd\n')).toBe('ab\nc');
    expect(find('b$\\n', 'ab\ncd\n')).toBe('b\n');
    expect(find('b\\_s\\+c', 'ab \n c')).toBe('b \n c');
  });
});

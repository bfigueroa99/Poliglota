import { describe, expect, it } from 'vitest';
import { parseRoute, hrefFor } from '../state';
import { tokenize } from './Code';
import { parseBlocks } from './Markdown';

describe('mini-markdown', () => {
  it('separa títulos, párrafos, listas, consejos y bloques de código', () => {
    const blocks = parseBlocks('### Hola\n\nUn párrafo\nque sigue.\n\n- uno\n- dos\n\n> ojo\n\n```rust\nfn main() {}\n\nlet x = 1;\n```');
    expect(blocks).toEqual([
      { kind: 'h', text: 'Hola' },
      { kind: 'p', text: 'Un párrafo que sigue.' },
      { kind: 'ul', items: ['uno', 'dos'] },
      { kind: 'tip', text: 'ojo' },
      { kind: 'code', lang: 'rust', code: 'fn main() {}\n\nlet x = 1;' },
    ]);
  });
});

describe('resaltado', () => {
  const classes = (code: string, syntax: Parameters<typeof tokenize>[1]) =>
    tokenize(code, syntax).filter((t) => t.c).map((t) => [t.t, t.c]);

  it('reconoce palabras clave, strings, números, comentarios y llamadas', () => {
    expect(classes('let x = "hola"; // fin', 'rust')).toEqual([
      ['let', 'kw'],
      ['"hola"', 'str'],
      ['// fin', 'com'],
    ]);
    expect(classes('println!("{}", 42)', 'rust')).toEqual([
      ['println', 'fn'],
      ['"{}"', 'str'],
      ['42', 'num'],
    ]);
  });

  it("distingue lifetimes de caracteres en Rust", () => {
    expect(classes("fn f<'a>(c: char) { 'x' }", 'rust')).toEqual([
      ['fn', 'kw'],
      ["'a", 'type'],
      ['char', 'type'],
      ["'x'", 'str'],
    ]);
  });

  it('JSX en JavaScript y TypeScript: etiquetas HTML como palabras clave y componentes como tipos', () => {
    expect(classes('return <div className="x">{n}</div>;', 'javascript')).toEqual([
      ['return', 'kw'],
      ['div', 'kw'],
      ['"x"', 'str'],
      ['div', 'kw'],
    ]);
    expect(classes('<Saludo name="Ada" />', 'jsx' as never)).toEqual([
      ['Saludo', 'type'],
      ['"Ada"', 'str'],
    ]);
    // Pegado a un nombre es un genérico o una comparación, no una etiqueta.
    expect(classes('useState<number>(0); a<b', 'typescript')).toEqual([
      ['number', 'type'],
      ['0', 'num'],
    ]);
  });

  it('marca el hueco ___ de los ejercicios de completar', () => {
    expect(classes('let ___ x = 5;', 'rust')).toContainEqual(['___', 'blank']);
  });

  it('SQL sin importar mayúsculas y Bash con variables', () => {
    expect(classes('SELECT nombre FROM alumnos', 'sql')).toEqual([
      ['SELECT', 'kw'],
      ['FROM', 'kw'],
    ]);
    expect(classes('echo "$HOME" $1 # nota', 'bash')).toEqual([
      ['echo', 'kw'],
      ['"$HOME"', 'str'],
      ['$1', 'var'],
      ['# nota', 'com'],
    ]);
  });

  it('Rattle: lo de Rust, con las palabras de los contratos', () => {
    expect(classes("fn mitad<'a>(n: u8) -> u8\n    requires { n < 9 }\n    ghost v: { ℕ },\n{ println!(\"x\") } // fin", 'rattle')).toEqual([
      ['fn', 'kw'],
      ["'a", 'type'],
      ['u8', 'type'],
      ['u8', 'type'],
      ['requires', 'kw'],
      ['9', 'num'],
      ['ghost', 'kw'],
      ['ℕ', 'type'],
      ['println', 'fn'],
      ['"x"', 'str'],
      ['// fin', 'com'],
    ]);
    // En Rust, `requires` es un nombre cualquiera.
    expect(classes('requires', 'rust')).toEqual([]);
  });

  it('AnTT: sus palabras clave, los naturales y los comentarios con --', () => {
    expect(classes('abbrev pub suma : List ℕ → ℕ -- la suma', 'antt')).toEqual([
      ['abbrev', 'kw'],
      ['pub', 'kw'],
      ['List', 'type'],
      ['ℕ', 'type'],
      ['ℕ', 'type'],
      ['-- la suma', 'com'],
    ]);
  });

  it('C++: el preprocesador, sus palabras clave y los tipos de la biblioteca estándar', () => {
    expect(classes('#include <vector>\nclass Nave {\npublic:\n    ~Nave() {}\n    auto& v = std::vector<int>{};\n};', 'cpp')).toEqual([
      ['#include <vector>', 'meta'],
      ['class', 'kw'],
      ['Nave', 'type'],
      ['public', 'kw'],
      ['Nave', 'fn'],
      ['auto', 'kw'],
      ['std', 'type'],
      ['vector', 'type'],
      ['int', 'type'],
    ]);
    // El separador de dígitos de C++14 no abre un texto, y una plantilla que se llama es una llamada.
    expect(classes("int n = 1'000; char c = 'x';", 'cpp')).toEqual([
      ['int', 'type'],
      ["1'000", 'num'],
      ['char', 'type'],
      ["'x'", 'str'],
    ]);
    expect(classes('auto p = std::make_unique<Nave>(3);', 'cpp')).toEqual([
      ['auto', 'kw'],
      ['std', 'type'],
      ['make_unique', 'fn'],
      ['Nave', 'type'],
      ['3', 'num'],
    ]);
    // El bloque de una lección puede decir `c++`.
    expect(classes('nullptr', 'c++' as never)).toEqual([['nullptr', 'kw']]);
  });

  it('Kotlin: sus palabras clave, una lambda después del nombre como llamada, los tipos y las plantillas dentro del texto', () => {
    expect(classes('data class P(val x: Int)\nval s: String? = null\nprintln(v.map { it * 2 })', 'kotlin')).toEqual([
      ['data', 'kw'],
      ['class', 'kw'],
      ['P', 'fn'],
      ['val', 'kw'],
      ['Int', 'type'],
      ['val', 'kw'],
      ['String', 'type'],
      ['null', 'kw'],
      ['println', 'fn'],
      ['map', 'fn'],
      ['it', 'kw'],
      ['2', 'num'],
    ]);
    expect(classes('fun f() = when (n) { else -> "$n ${n + 1}" } // fin', 'kotlin')).toEqual([
      ['fun', 'kw'],
      ['f', 'fn'],
      ['when', 'kw'],
      ['else', 'kw'],
      ['"$n ${n + 1}"', 'str'],
      ['// fin', 'com'],
    ]);
    // Una palabra clave antes de `{` sigue siendo palabra clave; `lazy {` es una llamada.
    expect(classes('try { f() } catch (e: Exception) { } finally { g() }', 'kotlin')).toEqual([
      ['try', 'kw'],
      ['f', 'fn'],
      ['catch', 'kw'],
      ['Exception', 'type'],
      ['finally', 'kw'],
      ['g', 'fn'],
    ]);
    expect(classes('val x by lazy { 1 }', 'kotlin')).toEqual([
      ['val', 'kw'],
      ['by', 'kw'],
      ['lazy', 'fn'],
      ['1', 'num'],
    ]);
    // El bloque de una lección puede decir `kt`.
    expect(classes('fun', 'kt' as never)).toEqual([['fun', 'kw']]);
  });

  it('Dockerfile: las instrucciones en mayúscula, las variables y los comentarios', () => {
    expect(classes('FROM python:3.13-slim AS base\nENV PORT=8000\n# corre\nCMD ["python", "app.py", "$PORT"]', 'dockerfile')).toEqual([
      ['FROM', 'kw'],
      ['3.13', 'num'],
      ['AS', 'kw'],
      ['ENV', 'kw'],
      ['PORT', 'type'],
      ['8000', 'num'],
      ['# corre', 'com'],
      ['CMD', 'kw'],
      ['"python"', 'str'],
      ['"app.py"', 'str'],
      ['"$PORT"', 'str'],
    ]);
    // `run` en minúscula es parte de un comando, no la instrucción.
    expect(classes('RUN echo run $HOME', 'dockerfile')).toEqual([
      ['RUN', 'kw'],
      ['$HOME', 'var'],
    ]);
  });

  it('YAML: las claves (también en una lista), los textos, los valores fijos y los comentarios', () => {
    expect(classes('services:\n  web:\n    ports:\n      - "8080:80"\n    restart: no # nunca\n  db:\n    - name: x\n    image: ${IMAGEN}', 'yaml')).toEqual([
      ['services', 'kw'],
      ['web', 'kw'],
      ['ports', 'kw'],
      ['"8080:80"', 'str'],
      ['restart', 'kw'],
      ['no', 'type'],
      ['# nunca', 'com'],
      ['db', 'kw'],
      ['name', 'kw'],
      ['image', 'kw'],
      ['${IMAGEN}', 'var'],
    ]);
    // Un `:` en medio de un valor no lo vuelve clave.
    expect(classes('image: redis:alpine', 'yaml')).toEqual([['image', 'kw']]);
    // El bloque de una lección puede decir `yml`.
    expect(classes('ports: $P', 'yml' as never)).toEqual([['ports', 'kw'], ['$P', 'var']]);
  });
});

describe('rutas', () => {
  it('ida y vuelta entre la ruta y el hash', () => {
    const routes = [
      { name: 'home' },
      { name: 'track', trackId: 'rust' },
      { name: 'level', trackId: 'vim', levelId: 'modos' },
      { name: 'profile' },
      { name: 'profile', section: 'estilo' },
      { name: 'dojo' },
      { name: 'review' },
      { name: 'practice', trackId: 'rust' },
      { name: 'practice', trackId: 'rust', worldIndex: 0 },
      { name: 'practice', trackId: 'teoria-de-la-computacion', worldIndex: 3 },
      { name: 'placement', trackId: 'vim', worldIndex: 2 },
      { name: 'daily' },
      { name: 'dailyCode' },
      { name: 'ahead' },
      { name: 'puzzles' },
      { name: 'puzzle', kind: 'laberinto', puzzleId: 'primeros-pasos' },
      { name: 'puzzle', kind: 'regex', puzzleId: 'dos-lenguajes' },
      { name: 'workshops' },
      { name: 'workshop', workshopId: 'bitacora-de-a-bordo' },
      { name: 'certification', trackId: 'rust' },
      { name: 'exam', trackId: 'teoria-de-la-computacion' },
      { name: 'certificate', trackId: 'rust' },
      { name: 'verify', code: 'ABCDEFGHJK' },
      { name: 'quick', trackId: 'rust', levelId: 'hola-mundo' },
      { name: 'challenge', trackId: 'rust', levelId: 'hola-mundo' },
    ] as const;
    for (const r of routes) expect(parseRoute(hrefFor(r))).toEqual(r);
    expect(parseRoute('#algo-raro')).toEqual({ name: 'home' });
    expect(parseRoute('#nivel-vim--')).toEqual({ name: 'home' });
    for (const hash of ['#repaso-rapido-', '#repaso-rapido-rust', '#repaso-rapido-rust--', '#repaso-rapido---uno']) expect(parseRoute(hash)).toEqual({ name: 'home' });
    for (const hash of ['#desafio-', '#desafio-rust', '#desafio-rust--', '#desafio---uno']) expect(parseRoute(hash)).toEqual({ name: 'home' });
    expect(hrefFor({ name: 'challenge', trackId: 'rust', levelId: 'hola-mundo' })).toBe('#desafio-rust--hola-mundo');
    expect(hrefFor({ name: 'level', trackId: 'rust', levelId: 'hola-mundo' })).toBe('#nivel-rust--hola-mundo');
    expect(parseRoute('#dojo')).toEqual({ name: 'dojo' });
    expect(hrefFor({ name: 'daily' })).toBe('#reto');
    expect(hrefFor({ name: 'dailyCode' })).toBe('#reto-codigo');
    expect(hrefFor({ name: 'dailyCode', day: '2026-12-20' })).toBe('#reto-codigo-2026-12-20');
    expect(parseRoute('#reto-codigo-2026-12-20')).toEqual({ name: 'dailyCode', day: '2026-12-20' });
    expect(parseRoute('#reto-codigo-2026-02-30')).toEqual({ name: 'dailyCode' });
    expect(hrefFor({ name: 'ahead' })).toBe('#repaso-adelantado');
    expect(hrefFor({ name: 'workshops' })).toBe('#talleres');
    expect(hrefFor({ name: 'certification', trackId: 'go' })).toBe('#certificacion-go');
    expect(parseRoute('#taller-')).toEqual({ name: 'home' });
  });

  it('el perfil abierto en la vitrina o en su tienda: `#perfil-estilo` y `#perfil-tienda`; otra sección no es una ruta', () => {
    expect(hrefFor({ name: 'profile', section: 'estilo' })).toBe('#perfil-estilo');
    expect(hrefFor({ name: 'profile', section: 'tienda' })).toBe('#perfil-tienda');
    expect(hrefFor({ name: 'profile' })).toBe('#perfil');
    expect(parseRoute('#perfil-estilo')).toEqual({ name: 'profile', section: 'estilo' });
    expect(parseRoute('#perfil-tienda')).toEqual({ name: 'profile', section: 'tienda' });
    expect(parseRoute('#perfil-ajustes')).toEqual({ name: 'home' });
  });

  it('un `%` suelto en el enlace no deja la app sin ruta: lo demás se lee igual', () => {
    expect(parseRoute('#%')).toEqual({ name: 'home' });
    expect(parseRoute('#pista-rust%')).toEqual({ name: 'track', trackId: 'rust%' });
    expect(parseRoute('#amigos-ABCDE23456%')).toEqual({ name: 'profile', friendCode: 'ABCDE23456' });
    expect(parseRoute('#verificar-%F0%9F')).toEqual({ name: 'verify', code: '%F0%9F' });
    expect(parseRoute('#verificar-%41%C3%A1%')).toEqual({ name: 'verify', code: 'Aá%' });
  });

  it('el enlace de una invitación: `#amigos-<código>`, como lo haya dejado quien lo pasó; uno roto abre el perfil', () => {
    const route = { name: 'profile', friendCode: 'ABCDE23456' };
    expect(hrefFor({ name: 'profile', friendCode: 'ABCDE23456' })).toBe('#amigos-ABCDE23456');
    for (const hash of ['#amigos-ABCDE23456', '#amigos-abcde-23456', '#amigos-ABCDE%2023456', '#amigos-ABCDE23456.']) expect(parseRoute(hash)).toEqual(route);
    // Corto, largo, con letras que ningún código lleva (I, L, O, 0, 1) o con otra cosa.
    for (const hash of ['#amigos-', '#amigos-ABCDE2345', '#amigos-ABCDE234567', '#amigos-ABCDE2345O', '#amigos-ILOVE23456', '#amigos-<b>hola</b>']) {
      expect(parseRoute(hash)).toEqual({ name: 'profile' });
    }
  });

  it('la guía de un mundo, y abierta en un nivel (un resultado del buscador): `#guia-vim--1--objetos-palabra`', () => {
    expect(hrefFor({ name: 'guide', trackId: 'vim', worldIndex: 1 })).toBe('#guia-vim--1');
    expect(hrefFor({ name: 'guide', trackId: 'vim', worldIndex: 1, levelId: 'objetos-palabra' })).toBe('#guia-vim--1--objetos-palabra');
    expect(parseRoute('#guia-vim--1')).toEqual({ name: 'guide', trackId: 'vim', worldIndex: 1 });
    expect(parseRoute('#guia-teoria-de-la-computacion--3--jefe-final')).toEqual({ name: 'guide', trackId: 'teoria-de-la-computacion', worldIndex: 3, levelId: 'jefe-final' });
    // Sin número de mundo no es una guía.
    for (const hash of ['#guia-', '#guia-vim', '#guia-vim--', '#guia-vim--x--modos']) expect(parseRoute(hash)).toEqual({ name: 'home' });
  });

  it('los puzzles: el índice y uno por tipo e id, separados por `--`', () => {
    expect(hrefFor({ name: 'puzzles' })).toBe('#puzzles');
    expect(hrefFor({ name: 'puzzle', kind: 'tuberias', puzzleId: 'la-ip-insistente' })).toBe('#puzzle-tuberias--la-ip-insistente');
    expect(parseRoute('#puzzle-fantasma--haiku-del-bug')).toEqual({ name: 'puzzle', kind: 'fantasma', puzzleId: 'haiku-del-bug' });
    // Sin tipo o sin id no es un puzzle: vuelve al inicio, como un nivel mal escrito.
    for (const hash of ['#puzzle-', '#puzzle-laberinto', '#puzzle-laberinto--', '#puzzle---uno']) expect(parseRoute(hash)).toEqual({ name: 'home' });
    // `#puzzles` es el índice, aunque empiece igual que un puzzle.
    expect(parseRoute('#puzzles')).toEqual({ name: 'puzzles' });
  });
});

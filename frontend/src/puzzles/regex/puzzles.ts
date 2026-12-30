// Los crucigramas de regex: originales, con palabras de programación y de dificultad creciente. Los fáciles usan
// clases, el punto y `|`; los medios suman `?`, `*`, `+`, rangos y negaciones; los difíciles, grupos y
// retrorreferencias. Cada uno tiene una sola solución sobre la A–Z: lo comprueba puzzles.test.ts con el buscador.
//
// Las barras invertidas van dobles: `'N(.)\\1'` es la pista N(.)\1.

import type { RegexPuzzle } from './logic';

export const REGEX_PUZZLES: RegexPuzzle[] = [
  {
    id: 'dos-lenguajes',
    title: 'Dos lenguajes',
    difficulty: 1,
    focus: 'alternativas con `|`, clases con `[ ]` y el punto',
    rows: [
      [{ pattern: 'GO|NO', explain: '«GO» o «NO»: la barra `|` separa las alternativas.' }],
      [{ pattern: '[JT]S', explain: 'una J o una T, y luego una S: los corchetes eligen una sola letra.' }],
    ],
    cols: [
      [{ pattern: 'G[JK]', explain: 'una G, y luego una J o una K.' }],
      [{ pattern: '.S', explain: 'una letra cualquiera y luego una S: el punto vale por cualquier letra.' }],
    ],
    solution: ['GO', 'JS'],
  },
  {
    id: 'editor-y-versiones',
    title: 'Editor y versiones',
    difficulty: 1,
    focus: 'clases y alternativas en tres columnas',
    rows: [
      [{ pattern: '[VW]I[MN]', explain: 'una V o una W, una I, y una M o una N.' }],
      [{ pattern: 'GIT|SVN|CVS', explain: '«GIT», «SVN» o «CVS»: tres sistemas de control de versiones.' }],
    ],
    cols: [
      [{ pattern: 'V.', explain: 'una V y una letra cualquiera.' }],
      [{ pattern: 'II|IO', explain: '«II» o «IO».' }],
      [{ pattern: 'MT|NO', explain: '«MT» o «NO».' }],
    ],
    solution: ['VIM', 'GIT'],
  },
  {
    id: 'gestores-de-paquetes',
    title: 'Gestores de paquetes',
    difficulty: 1,
    focus: 'cruzar lo que dicen las filas con lo que dicen las columnas',
    rows: [
      [{ pattern: 'PIP|GEM', explain: '«PIP» o «GEM», los gestores de paquetes de Python y de Ruby.' }],
      [{ pattern: '[AN]P[MT]', explain: 'una A o una N, una P, y una M o una T.' }],
    ],
    cols: [
      [{ pattern: '.N', explain: 'una letra cualquiera y luego una N.' }],
      [{ pattern: 'IP|UP', explain: '«IP» o «UP».' }],
      [{ pattern: 'PM|AM', explain: '«PM» o «AM».' }],
    ],
    solution: ['PIP', 'NPM'],
  },
  {
    id: 'datos-y-formatos',
    title: 'Datos y formatos',
    difficulty: 1,
    focus: 'descartar alternativas de una fila con lo que piden las columnas',
    rows: [
      [{ pattern: 'S[QT]L', explain: 'una S, una Q o una T, y una L.' }],
      [{ pattern: 'CSV|TSV|XML', explain: '«CSV», «TSV» o «XML»: tres formatos de datos en texto.' }],
    ],
    cols: [
      [{ pattern: 'S[CX]', explain: 'una S, y luego una C o una X.' }],
      [{ pattern: 'QS|TM', explain: '«QS» o «TM».' }],
      [{ pattern: '.V', explain: 'una letra cualquiera y luego una V.' }],
    ],
    solution: ['SQL', 'CSV'],
  },
  {
    id: 'repeticiones',
    title: 'Repeticiones',
    difficulty: 2,
    focus: 'cuantificadores: `?`, `*` y `+`',
    rows: [
      [{ pattern: 'F?O+R*', explain: 'una F opcional (`?` es cero o una vez), una o más O (`+`) y cero o más R (`*`).' }],
      [{ pattern: 'I[N-T]+', explain: 'una I y luego una o más letras de la N a la T.' }],
      [{ pattern: 'N?E*W+', explain: 'una N opcional, cero o más E y una o más W.' }],
    ],
    cols: [
      [{ pattern: '[D-F]I[^AEIOU]', explain: 'una D, E o F, una I y una consonante: `[^AEIOU]` es cualquier letra menos las vocales.' }],
      [{ pattern: 'ON?E+', explain: 'una O, una N opcional y una o más E.' }],
      [{ pattern: 'R?[T-W]+', explain: 'una R opcional y una o más letras de la T a la W.' }],
    ],
    solution: ['FOR', 'INT', 'NEW'],
  },
  {
    id: 'lo-que-no-es',
    title: 'Lo que no es',
    difficulty: 2,
    focus: 'negaciones con `[^…]` y rangos',
    rows: [
      [{ pattern: 'C[^EIOU]+', explain: 'una C y luego una o más letras que no son E, I, O ni U (la A sí vale).' }],
      [{ pattern: 'S?E*D+', explain: 'una S opcional, cero o más E y una o más D.' }],
      [{ pattern: 'A[^X-Z]+', explain: 'una A y luego una o más letras que no son X, Y ni Z.' }],
    ],
    cols: [
      [{ pattern: '[^AEIOU]+A', explain: 'una o más consonantes y una A al final.' }],
      [{ pattern: '[AEIOU]+[^A-V]', explain: 'una o más vocales y una letra que no va de la A a la V: una W, X, Y o Z.' }],
      [{ pattern: 'T[A-F]?K+', explain: 'una T, una letra opcional de la A a la F y una o más K.' }],
    ],
    solution: ['CAT', 'SED', 'AWK'],
  },
  {
    id: 'verbos-de-maquina',
    title: 'Verbos de máquina',
    difficulty: 2,
    focus: 'cuantificadores y rangos que solo calzan cruzando filas y columnas',
    rows: [
      [{ pattern: 'L[^AEIU]+', explain: 'una L y luego una o más letras que no son A, E, I ni U (la O sí vale).' }],
      [{ pattern: 'AD?D+', explain: 'una A, una D opcional y una o más D.' }],
      [{ pattern: 'P[T-V]+', explain: 'una P y luego una o más letras de la T a la V.' }],
    ],
    cols: [
      [{ pattern: 'L?A+P', explain: 'una L opcional, una o más A y una P.' }],
      [{ pattern: 'O+[C-E]*U', explain: 'una o más O, cero o más letras de la C a la E, y una U.' }],
      [{ pattern: 'GD*T+', explain: 'una G, cero o más D y una o más T.' }],
    ],
    solution: ['LOG', 'ADD', 'PUT'],
  },
  {
    id: 'dos-pistas-a-la-vez',
    title: 'Dos pistas a la vez',
    difficulty: 2,
    focus: 'filas que cumplen dos pistas al mismo tiempo',
    rows: [
      [
        { pattern: '[A-C][^AEIO]+', explain: 'una A, B o C, y luego una o más letras que no son A, E, I ni O.' },
        { pattern: '.*G', explain: 'cualquier cosa (`.*` es cualquier letra, las veces que sea, incluso ninguna) y una G al final.' },
      ],
      [
        { pattern: '[AEIOU]N*[^AEIOU]+', explain: 'una vocal, cero o más N y una o más consonantes.' },
        { pattern: '[I-N]+[^U-Z]', explain: 'una o más letras de la I a la N, y al final una que no va de la U a la Z.' },
      ],
      [{ pattern: '[R-T]+Y', explain: 'una o más R, S o T, y una Y al final.' }],
    ],
    cols: [
      [{ pattern: 'B[^AEOU]+T', explain: 'una B, una o más letras que no son A, E, O ni U, y una T.' }],
      [{ pattern: 'UN*R+', explain: 'una U, cero o más N y una o más R.' }],
      [{ pattern: '[^A-F]T*Y+', explain: 'una letra que no va de la A a la F, cero o más T y una o más Y.' }],
    ],
    solution: ['BUG', 'INT', 'TRY'],
  },
  {
    id: 'ecos',
    title: 'Ecos',
    difficulty: 3,
    focus: 'grupos `( )` y retrorreferencias `\\1`',
    rows: [
      [{ pattern: '(.)[AEIOU]\\1', explain: 'una letra, una vocal y otra vez la primera letra: `(.)` la atrapa y `\\1` la repite.' }],
      [{ pattern: '(.)\\1[^AEIOU]', explain: 'una misma letra dos veces seguidas y luego una consonante.' }],
      [{ pattern: '([^AEIOU])O\\1', explain: 'una consonante, una O y la misma consonante otra vez.' }],
    ],
    cols: [
      [{ pattern: '[M-O]+P', explain: 'una o más M, N u O, y una P al final.' }],
      [{ pattern: '[A-D](.)\\1', explain: 'una A, B, C o D, y luego una misma letra dos veces.' }],
      [{ pattern: 'N(.)\\1', explain: 'una N y luego una misma letra dos veces.' }],
    ],
    solution: ['NAN', 'OOP', 'POP'],
  },
  {
    id: 'cuatro-por-cuatro',
    title: 'Cuatro por cuatro',
    difficulty: 3,
    focus: 'grupos, `(..)\\1` y dos pistas por fila en un tablero de 4×4',
    rows: [
      [
        { pattern: '.(A).\\1', explain: 'una letra cualquiera, una A, otra cualquiera y otra vez lo que atrapó el grupo: otra A.' },
        { pattern: '[JAVA]+', explain: 'una o más J, A o V: repetir la A dentro de la clase no cambia nada.' },
      ],
      [
        { pattern: 'A[^AEIOU]+', explain: 'una A y luego una o más consonantes.' },
        { pattern: '[^S]+S', explain: 'una o más letras que no son S, y una S al final.' },
      ],
      [{ pattern: 'JS?O+N', explain: 'una J, una S opcional, una o más O y una N.' }],
      [{ pattern: '(A).\\1[X-Z]', explain: 'una A, una letra cualquiera, otra A y al final una X, Y o Z.' }],
    ],
    cols: [
      [{ pattern: '(..)\\1', explain: 'dos letras y las mismas dos otra vez, en el mismo orden.' }],
      [{ pattern: '[AEIOU][R-S]+J', explain: 'una vocal, una o más R o S, y una J.' }],
      [{ pattern: '[S-W](G|O)+A', explain: 'una letra de la S a la W, una o más G u O (el grupo elige una cada vez) y una A.' }],
      [{ pattern: 'A[S-Z]N?X+', explain: 'una A, una letra de la S a la Z, una N opcional y una o más X.' }],
    ],
    solution: ['JAVA', 'ARGS', 'JSON', 'AJAX'],
  },
  {
    id: 'pruebas-y-ecos',
    title: 'Pruebas y ecos',
    difficulty: 3,
    focus: 'retrorreferencias que obligan a repetir letras en un tablero de 4×4',
    rows: [
      [{ pattern: '(T)[^T]+\\1', explain: 'una T, una o más letras que no son T, y otra vez lo que atrapó el grupo: una T.' }],
      [{ pattern: '(E|O)C+H?O', explain: 'una E o una O, una o más C, una H opcional y una O.' }],
      [{ pattern: '[M-O]U(.)\\1', explain: 'una M, N u O, una U, y una misma letra dos veces.' }],
      [{ pattern: '.(.)T\\1', explain: 'una letra cualquiera, otra que el grupo atrapa, una T y la atrapada otra vez.' }],
    ],
    cols: [
      [{ pattern: 'TE+N*D', explain: 'una T, una o más E, cero o más N y una D.' }],
      [{ pattern: 'EC?U+A', explain: 'una E, una C opcional, una o más U y una A.' }],
      [{ pattern: 'S+H?[^AEIOU]T', explain: 'una o más S, una H opcional, una consonante y una T.' }],
      [{ pattern: '(T|S)OL+A', explain: 'una T o una S, una O, una o más L y una A.' }],
    ],
    solution: ['TEST', 'ECHO', 'NULL', 'DATA'],
  },
];

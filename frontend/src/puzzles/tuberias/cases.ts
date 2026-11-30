// Los casos con que se compara el simulador con GNU: cada comando y cada bandera con varias entradas, bordes
// incluidos (línea final vacía, sin salto final, espacios al comienzo, empates en sort). `generate-gnu.mjs` corre
// cada uno en bash con LC_ALL=C y guarda la salida en gnu.json; las pruebas exigen que el simulador dé lo mismo.

import type { Command } from './sim';

/** El nombre del archivo de entrada de los casos: la línea de shell lo lee con `cat`. */
export const CASE_FILE = 'entrada.txt';

export interface SimCase {
  /** Único: es la clave del caso en gnu.json. */
  name: string;
  input: string;
  pipeline: Command[];
}

const INPUTS = {
  log: [
    '10.0.0.5 GET /index.html 200',
    '10.0.0.7 get /blog 200',
    '10.0.0.5 GET /favicon.ico 404',
    '10.0.0.9 POST /login 200',
    '10.0.0.12 GET /wp-admin 404',
    '10.0.0.7 GET /blog/404-no-encontrado 200',
    '10.0.0.9 Post /logout 500',
    '10.0.0.12 GET /a+b 404',
    '10.0.0.5 GET /aab|x 200',
    '',
  ].join('\n'),
  numeros: ['10', '9', 'abc', '-1', '.5', '0', '-0', '  12', '1,000', '+3', '1.', '007', '', 'b', '9', '-2.5', '100', '9.10', '9.9', ''].join(
    '\n',
  ),
  palabras: ['pera', 'Manzana', 'pera', 'pera', 'uva', 'manzana', 'Uva', 'uva', 'kiwi', 'pera', 'banana', 'kiwi', '', ''].join('\n'),
  csv: ['ana,Lima,30', 'beto,,12', 'caro,Quito,9', 'sin coma', 'dani,Lima,100,extra', 'eli,Quito', 'fede,Bogota,9', ',vacio,1', ''].join('\n'),
  columnas: ['  b   2 x', 'a 10 y', '\tc 2  z', ' a   1 w', 'b 10 v', 'a 1', ''].join('\n'),
  sinSalto: 'uno\ndos\ntres\ndos',
  vacio: '',
  vacias: '\n\n\n',
  conf: ['# ajustes', 'tema = oscuro', '', '# letra', 'letra = 14', 'color = #ffcc00', '   # con espacios', ''].join('\n'),
  conteos: ['b', 'a', 'c', 'a', 'b', 'd', 'c', 'e', 'a', 'f', 'b', 'c', ''].join('\n'),
  muchas: `${'x\n'.repeat(12)}y\n${'z\n'.repeat(3)}`,
  pedidos: ['1,ana,pan;leche', '2,beto,cafe', '3,caro,pan;cafe;queso', '4,dani,leche;pan', ''].join('\n'),
};

const c = (name: string, input: string, ...pipeline: Command[]): SimCase => ({ name, input, pipeline });

export const SIM_CASES: SimCase[] = [
  // cat solo: la entrada tal cual, sin salto final si no lo tenía.
  c('cat sin salto final', INPUTS.sinSalto),
  c('cat con línea final vacía', INPUTS.palabras),

  // grep
  c('grep literal', INPUTS.log, { name: 'grep', pattern: '404' }),
  c('grep -v', INPUTS.log, { name: 'grep', pattern: '404', v: true }),
  c('grep -i', INPUTS.log, { name: 'grep', pattern: 'get', i: true }),
  c('grep sin -i distingue mayúsculas', INPUTS.log, { name: 'grep', pattern: 'get' }),
  c('grep -c', INPUTS.log, { name: 'grep', pattern: 'GET', c: true }),
  c('grep -vc', INPUTS.log, { name: 'grep', pattern: 'GET', v: true, c: true }),
  c('grep -ic', INPUTS.log, { name: 'grep', pattern: 'post', i: true, c: true }),
  c('grep -vi', INPUTS.log, { name: 'grep', pattern: 'get', v: true, i: true }),
  c('grep -E alternativa', INPUTS.log, { name: 'grep', pattern: 'POST|500', E: true }),
  c('grep sin -E la barra es literal', INPUTS.log, { name: 'grep', pattern: 'aab|x' }),
  c('grep barra invertida | de GNU', INPUTS.log, { name: 'grep', pattern: 'POST\\|500' }),
  c('grep + es literal sin -E', INPUTS.log, { name: 'grep', pattern: 'a+b' }),
  c('grep -E con +', INPUTS.log, { name: 'grep', pattern: 'a+b', E: true }),
  c('grep -E con grupo y ancla', INPUTS.log, { name: 'grep', pattern: '^10\\.0\\.0\\.(5|9) ', E: true }),
  c('grep ancla al final', INPUTS.log, { name: 'grep', pattern: '404$' }),
  c('grep ancla al comienzo', INPUTS.conf, { name: 'grep', pattern: '^#' }),
  c('grep -v ancla al comienzo', INPUTS.conf, { name: 'grep', pattern: '^#', v: true }),
  c('grep -v # sin ancla', INPUTS.conf, { name: 'grep', pattern: '#', v: true }),
  c('grep líneas vacías', INPUTS.conf, { name: 'grep', pattern: '^$', c: true }),
  c('grep punto', INPUTS.log, { name: 'grep', pattern: 'P.st' }),
  c('grep corchetes', INPUTS.log, { name: 'grep', pattern: ' [45]0[04]$' }),
  c('grep clase POSIX', INPUTS.palabras, { name: 'grep', pattern: '^[[:upper:]]' }),
  c('grep corchete negado', INPUTS.palabras, { name: 'grep', pattern: '^[^pk]' }),
  c('grep -i con corchetes', INPUTS.palabras, { name: 'grep', pattern: '^[m-u]', i: true }),
  c('grep intervalo básico', INPUTS.log, { name: 'grep', pattern: 'a\\{2\\}' }),
  c('grep -E intervalo', INPUTS.log, { name: 'grep', pattern: '0{2}', E: true }),
  c('grep asterisco', INPUTS.palabras, { name: 'grep', pattern: 'pe*ra' }),
  c('grep asterisco inicial es literal', INPUTS.log, { name: 'grep', pattern: '*b' }),
  c('grep -v con línea final vacía', INPUTS.palabras, { name: 'grep', pattern: 'pera', v: true }),
  c('grep sin salto final', INPUTS.sinSalto, { name: 'grep', pattern: 'do' }),
  c('grep -c sin coincidencias', INPUTS.log, { name: 'grep', pattern: 'DELETE', c: true }),
  c('grep sin coincidencias', INPUTS.log, { name: 'grep', pattern: 'DELETE' }),
  c('grep -c entrada vacía', INPUTS.vacio, { name: 'grep', pattern: 'x', c: true }),

  // sort
  c('sort', INPUTS.palabras, { name: 'sort' }),
  c('sort -r', INPUTS.palabras, { name: 'sort', r: true }),
  c('sort -u', INPUTS.palabras, { name: 'sort', u: true }),
  c('sort -ru', INPUTS.palabras, { name: 'sort', r: true, u: true }),
  c('sort -n', INPUTS.numeros, { name: 'sort', n: true }),
  c('sort -rn', INPUTS.numeros, { name: 'sort', r: true, n: true }),
  c('sort -nu', INPUTS.numeros, { name: 'sort', n: true, u: true }),
  c('sort -rnu', INPUTS.numeros, { name: 'sort', r: true, n: true, u: true }),
  c('sort de números sin -n', INPUTS.numeros, { name: 'sort' }),
  c('sort -k2 con blancos', INPUTS.columnas, { name: 'sort', key: '2' }),
  c('sort -k2,2 con blancos', INPUTS.columnas, { name: 'sort', key: '2,2' }),
  c('sort -n -k2', INPUTS.columnas, { name: 'sort', n: true, key: '2' }),
  c('sort -rn -k2,2', INPUTS.columnas, { name: 'sort', r: true, n: true, key: '2,2' }),
  c('sort -u -k1,1', INPUTS.columnas, { name: 'sort', u: true, key: '1,1' }),
  c('sort -k3 campo que falta', INPUTS.columnas, { name: 'sort', key: '3' }),
  c('sort -t, -k2', INPUTS.csv, { name: 'sort', separator: ',', key: '2' }),
  c('sort -t, -k2,2', INPUTS.csv, { name: 'sort', separator: ',', key: '2,2' }),
  c('sort -n -t, -k3,3', INPUTS.csv, { name: 'sort', n: true, separator: ',', key: '3,3' }),
  c('sort -rn -t, -k3,3', INPUTS.csv, { name: 'sort', r: true, n: true, separator: ',', key: '3,3' }),
  c('sort -nu -t, -k3,3', INPUTS.csv, { name: 'sort', n: true, u: true, separator: ',', key: '3,3' }),
  c('sort -n -t, -k3', INPUTS.csv, { name: 'sort', n: true, separator: ',', key: '3' }),
  c('sort -r -t, -k1,1', INPUTS.csv, { name: 'sort', r: true, separator: ',', key: '1,1' }),
  c('sort -t, sin -k', INPUTS.csv, { name: 'sort', separator: ',' }),
  c('sort sin salto final', INPUTS.sinSalto, { name: 'sort' }),
  c('sort -u solo líneas vacías', INPUTS.vacias, { name: 'sort', u: true }),
  c('sort entrada vacía', INPUTS.vacio, { name: 'sort' }),

  // uniq
  c('uniq solo junta las seguidas', INPUTS.palabras, { name: 'uniq' }),
  c('uniq -c', INPUTS.palabras, { name: 'uniq', c: true }),
  c('sort | uniq', INPUTS.palabras, { name: 'sort' }, { name: 'uniq' }),
  c('sort | uniq -c', INPUTS.palabras, { name: 'sort' }, { name: 'uniq', c: true }),
  c('uniq -c con dos cifras', INPUTS.muchas, { name: 'uniq', c: true }),
  c('uniq -c líneas vacías', INPUTS.vacias, { name: 'uniq', c: true }),
  c('uniq sin salto final', 'a\nb\nb', { name: 'uniq', c: true }),
  c('uniq entrada vacía', INPUTS.vacio, { name: 'uniq', c: true }),

  // head y tail
  c('head -n 3', INPUTS.palabras, { name: 'head', lines: 3 }),
  c('head -n más que las líneas', INPUTS.palabras, { name: 'head', lines: 100 }),
  c('head -n 1', INPUTS.numeros, { name: 'head', lines: 1 }),
  c('head sin salto final', INPUTS.sinSalto, { name: 'head', lines: 10 }),
  c('head entrada vacía', INPUTS.vacio, { name: 'head', lines: 5 }),
  c('tail -n 2', INPUTS.numeros, { name: 'tail', lines: 2 }),
  c('tail -n 1 con línea final vacía', INPUTS.palabras, { name: 'tail', lines: 1 }),
  c('tail -n 3 con línea final vacía', INPUTS.palabras, { name: 'tail', lines: 3 }),
  c('tail sin salto final', INPUTS.sinSalto, { name: 'tail', lines: 2 }),
  c('tail -n más que las líneas', INPUTS.sinSalto, { name: 'tail', lines: 10 }),
  c('tail entrada vacía', INPUTS.vacio, { name: 'tail', lines: 3 }),

  // wc -l
  c('wc -l', INPUTS.log, { name: 'wc' }),
  c('wc -l sin salto final', INPUTS.sinSalto, { name: 'wc' }),
  c('wc -l entrada vacía', INPUTS.vacio, { name: 'wc' }),
  c('wc -l líneas vacías', INPUTS.vacias, { name: 'wc' }),

  // cut
  c('cut -d, -f2', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '2' }),
  c('cut -d, -f1,3', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '1,3' }),
  c('cut -d, -f3,1 sale en orden', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '3,1' }),
  c('cut -d, -f2-', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '2-' }),
  c('cut -d, -f-2', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '-2' }),
  c('cut -d, -f2-3', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '2-3' }),
  c('cut -d, -f5 que no existe', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '5' }),
  c('cut -d espacio con varios seguidos', INPUTS.columnas, { name: 'cut', delimiter: ' ', fields: '2' }),
  c('cut -d espacio -f1', INPUTS.log, { name: 'cut', delimiter: ' ', fields: '1' }),
  c('cut -d:', 'root:x:0\nana:x:1000\nsin dos puntos\n', { name: 'cut', delimiter: ':', fields: '1,3' }),
  c('cut -d;', INPUTS.pedidos, { name: 'cut', delimiter: ';', fields: '2' }),
  c('cut con línea final vacía', INPUTS.palabras, { name: 'cut', delimiter: ',', fields: '1' }),
  c('cut sin salto final', INPUTS.sinSalto, { name: 'cut', delimiter: 'o', fields: '1' }),

  // tr
  c('tr a-z A-Z', INPUTS.palabras, { name: 'tr', set1: 'a-z', set2: 'A-Z' }),
  c('tr A-Z a-z', INPUTS.log, { name: 'tr', set1: 'A-Z', set2: 'a-z' }),
  c('tr con clases', INPUTS.palabras, { name: 'tr', set1: '[:lower:]', set2: '[:upper:]' }),
  c('tr coma por salto', INPUTS.csv, { name: 'tr', set1: ',', set2: '\\n' }),
  c('tr punto y coma por salto', INPUTS.pedidos, { name: 'tr', set1: ';', set2: '\\n' }),
  c('tr salto por espacio', INPUTS.sinSalto, { name: 'tr', set1: '\\n', set2: ' ' }),
  c('tr espacio por salto', INPUTS.log, { name: 'tr', set1: ' ', set2: '\\n' }),
  c('tr SET2 más corto', INPUTS.palabras, { name: 'tr', set1: 'aeiou', set2: 'x' }),
  c('tr letra repetida en SET1', INPUTS.palabras, { name: 'tr', set1: 'aa', set2: 'xy' }),
  c('tr dos conjuntos', INPUTS.pedidos, { name: 'tr', set1: ',;', set2: ' \\n' }),
  c('tr -d coma', INPUTS.csv, { name: 'tr', d: true, set1: ',' }),
  c('tr -d saltos', INPUTS.sinSalto, { name: 'tr', d: true, set1: '\\n' }),
  c('tr -d dígitos', INPUTS.log, { name: 'tr', d: true, set1: '[:digit:]' }),
  c('tr -d rango', INPUTS.palabras, { name: 'tr', d: true, set1: 'a-m' }),
  c('tr -d comillas', 'dijo "hola"\n"chao"\n', { name: 'tr', d: true, set1: '"' }),

  // rev, nl, awk
  c('rev', INPUTS.palabras, { name: 'rev' }),
  c('rev sin salto final', INPUTS.sinSalto, { name: 'rev' }),
  c('nl', INPUTS.palabras, { name: 'nl' }),
  c('nl con espacios y líneas vacías', INPUTS.conf, { name: 'nl' }),
  c('nl sin salto final', INPUTS.sinSalto, { name: 'nl' }),
  c('awk $1', INPUTS.log, { name: 'awk', field: 1 }),
  c('awk $2 con blancos al comienzo', INPUTS.columnas, { name: 'awk', field: 2 }),
  c('awk $3 que a veces falta', INPUTS.columnas, { name: 'awk', field: 3 }),
  c('awk $0', INPUTS.columnas, { name: 'awk', field: 0 }),
  c('awk con línea final vacía', INPUTS.palabras, { name: 'awk', field: 1 }),

  // Tuberías completas
  c(
    'top 3 con empates',
    INPUTS.conteos,
    { name: 'sort' },
    { name: 'uniq', c: true },
    { name: 'sort', r: true, n: true },
    { name: 'head', lines: 3 },
  ),
  c('sort -n de uniq -c con empates', INPUTS.conteos, { name: 'sort' }, { name: 'uniq', c: true }, { name: 'sort', n: true }),
  c(
    'top de IPs',
    INPUTS.log,
    { name: 'cut', delimiter: ' ', fields: '1' },
    { name: 'sort' },
    { name: 'uniq', c: true },
    { name: 'sort', r: true, n: true },
  ),
  c(
    'top de IPs con awk',
    INPUTS.log,
    { name: 'awk', field: 1 },
    { name: 'sort' },
    { name: 'uniq', c: true },
    { name: 'sort', r: true, n: true },
    { name: 'head', lines: 2 },
  ),
  c(
    'productos de los pedidos',
    INPUTS.pedidos,
    { name: 'cut', delimiter: ',', fields: '3' },
    { name: 'tr', set1: ';', set2: '\\n' },
    { name: 'sort' },
    { name: 'uniq', c: true },
    { name: 'sort', r: true, n: true },
  ),
  c('comentarios fuera y contar', INPUTS.conf, { name: 'grep', pattern: '^#', v: true }, { name: 'wc' }),
  c('ciudades sin repetir', INPUTS.csv, { name: 'cut', delimiter: ',', fields: '2' }, { name: 'sort', u: true }),
  c('los dos últimos números', INPUTS.numeros, { name: 'sort', n: true }, { name: 'tail', lines: 2 }),
  c('numerar los primeros', INPUTS.palabras, { name: 'sort', u: true }, { name: 'nl' }, { name: 'head', lines: 3 }),
  c('palabras de atrás para adelante', INPUTS.palabras, { name: 'rev' }, { name: 'sort' }, { name: 'rev' }),
];

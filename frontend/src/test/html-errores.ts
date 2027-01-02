// Los errores típicos de los talleres de HTML y CSS, y las otras formas correctas de escribir cada paso. Los usan las
// pruebas del contenido (workshops/html.test.ts, en jsdom) y la e2e (estatico/talleres.e2e.ts, en Chromium): cada
// prueba de cada paso tiene al menos un error que la hace fallar, y cada forma correcta pasa todas.

/** Cambia un trozo de la solución por otro. Si el trozo ya no está, lanza: así la tabla no queda vieja sin que se note. */
const swap =
  (from: string, to: string) =>
  (solution: string): string => {
    if (!solution.includes(from)) throw new Error(`No está en la solución: ${from}`);
    return solution.replace(from, to);
  };

const chain =
  (...fns: ((s: string) => string)[]) =>
  (s: string) =>
    fns.reduce((acc, f) => f(acc), s);

export interface HtmlVariant {
  workshop: string;
  /** El paso, desde 0. */
  step: number;
  what: string;
  code: (solution: string) => string;
}

/** Un error típico y la prueba (desde 0) que tiene que fallar con él. Las demás pueden fallar o no. */
export interface HtmlMistake extends HtmlVariant {
  test: number;
}

const F = 'ficha-de-la-nave';
const T = 'tablero-de-la-bahia';

export const HTML_MISTAKES: readonly HtmlMistake[] = [
  { workshop: F, step: 0, test: 0, what: 'sin lang', code: swap('<html lang="es">', '<html>') },
  { workshop: F, step: 0, test: 0, what: 'el lang en <head>', code: swap('<html lang="es">\n  <head>', '<html>\n  <head lang="es">') },
  { workshop: F, step: 0, test: 1, what: 'el título en el body', code: chain(swap('    <title>Ficha de la nave</title>\n', ''), swap('  <body>\n', '  <body>\n    <title>Ficha de la nave</title>\n')) },
  { workshop: F, step: 0, test: 1, what: 'otro título', code: swap('Ficha de la nave</title>', 'Ficha de nave</title>') },

  { workshop: F, step: 1, test: 0, what: 'un h2 de título', code: swap('<h1>Aurora</h1>', '<h2>Aurora</h2>') },
  { workshop: F, step: 1, test: 0, what: 'dos h1', code: swap('<h1>Aurora</h1>', '<h1>Aurora</h1>\n    <h1>Nave de carga</h1>') },
  { workshop: F, step: 1, test: 1, what: 'el texto sin <p>', code: swap('<p>Nave de carga de la flota del sur. Lleva agua, semillas y repuestos.</p>', 'Nave de carga de la flota del sur.') },
  { workshop: F, step: 1, test: 1, what: 'el párrafo antes del título', code: swap('    <h1>Aurora</h1>\n    <p>Nave de carga de la flota del sur. Lleva agua, semillas y repuestos.</p>', '    <p>Nave de carga de la flota del sur.</p>\n    <h1>Aurora</h1>') },

  { workshop: F, step: 2, test: 0, what: 'un párrafo en negrita en vez del h2', code: swap('<h2>Tripulación</h2>', '<p><strong>Tripulación</strong></p>') },
  { workshop: F, step: 2, test: 1, what: 'una lista numerada', code: chain(swap('    <ul>\n      <li>Ada', '    <ol>\n      <li>Ada'), swap('</li>\n    </ul>', '</li>\n    </ol>')) },
  { workshop: F, step: 2, test: 1, what: 'todos en un <li>', code: swap('<li>Ada, capitana</li>\n      <li>Bruno, piloto</li>\n      <li>Carla, ingeniera</li>', '<li>Ada, Bruno y Carla</li>') },

  { workshop: F, step: 3, test: 0, what: 'un h3', code: swap('<h2>Ruta</h2>', '<h3>Ruta</h3>') },
  { workshop: F, step: 3, test: 1, what: 'con viñetas', code: chain(swap('    <ol>\n      <li>Tierra', '    <ul>\n      <li>Tierra'), swap('<li>Marte</li>\n    </ol>', '<li>Marte</li>\n    </ul>')) },
  { workshop: F, step: 3, test: 1, what: 'otro orden', code: swap('<li>Luna</li>\n      <li>Marte</li>', '<li>Marte</li>\n      <li>Luna</li>') },

  { workshop: F, step: 4, test: 0, what: 'otro archivo', code: swap('src="aurora.png"', 'src="aurora.jpg"') },
  { workshop: F, step: 4, test: 1, what: 'sin alt', code: swap(' alt="La Aurora acoplada a la estación, con la bodega abierta"', '') },
  { workshop: F, step: 4, test: 1, what: 'alt vacío', code: swap('alt="La Aurora acoplada a la estación, con la bodega abierta"', 'alt=""') },
  { workshop: F, step: 4, test: 1, what: 'el alt es el archivo', code: swap('alt="La Aurora acoplada a la estación, con la bodega abierta"', 'alt="aurora.png"') },
  { workshop: F, step: 4, test: 1, what: 'el alt dice «foto»', code: swap('alt="La Aurora acoplada a la estación, con la bodega abierta"', 'alt="Foto"') },
  { workshop: F, step: 4, test: 2, what: 'sin height', code: swap(' height="300"', '') },
  { workshop: F, step: 4, test: 2, what: 'con px', code: swap('width="600"', 'width="600px"') },

  { workshop: F, step: 5, test: 0, what: 'sin id', code: swap('<h2 id="ruta">', '<h2>') },
  { workshop: F, step: 5, test: 0, what: 'el id repetido', code: swap('    <ol>', '    <ol id="ruta">') },
  { workshop: F, step: 5, test: 1, what: 'sin #', code: swap('href="#ruta"', 'href="ruta"') },
  { workshop: F, step: 5, test: 2, what: '«haz clic aquí»', code: swap('>Ver la ruta del viaje<', '>Haz clic aquí<') },

  { workshop: F, step: 6, test: 0, what: 'con get', code: swap('method="post"', 'method="get"') },
  { workshop: F, step: 6, test: 0, what: 'sin action', code: swap(' action="/asientos"', '') },
  { workshop: F, step: 6, test: 1, what: 'sin required', code: swap('name="nombre" required', 'name="nombre"') },
  { workshop: F, step: 6, test: 1, what: 'sin name', code: swap(' name="nombre"', '') },
  { workshop: F, step: 6, test: 2, what: 'el for no calza', code: swap('<label for="nombre">', '<label for="Nombre">') },
  { workshop: F, step: 6, test: 2, what: 'sin label', code: swap('      <label for="nombre">Nombre</label>\n', '') },

  { workshop: F, step: 7, test: 0, what: 'un campo de texto', code: swap('type="date"', 'type="text"') },
  { workshop: F, step: 7, test: 0, what: 'la fecha sin required', code: swap('type="date" required', 'type="date"') },
  { workshop: F, step: 7, test: 1, what: 'el label de la fecha sin for', code: swap('<label for="fecha">', '<label>') },
  { workshop: F, step: 7, test: 2, what: 'type="button"', code: swap('<button>Apartar el asiento</button>', '<button type="button">Apartar el asiento</button>') },
  { workshop: F, step: 7, test: 2, what: 'el botón fuera del formulario', code: swap('      <button>Apartar el asiento</button>\n    </form>', '    </form>\n    <button>Apartar el asiento</button>') },

  { workshop: T, step: 0, test: 0, what: 'los enlaces en una lista', code: swap('<a href="#carga">Carga</a>', '<span><a href="#carga">Carga</a></span>') },
  { workshop: T, step: 0, test: 0, what: 'otro orden', code: swap('<a href="#turnos">Turnos</a>\n      <a href="#clima">Clima</a>', '<a href="#clima">Clima</a>\n      <a href="#turnos">Turnos</a>') },
  { workshop: T, step: 0, test: 1, what: 'una sin class', code: swap('<section class="tarjeta" id="clima">', '<section id="clima">') },
  { workshop: T, step: 0, test: 1, what: 'un id que no calza', code: swap('id="turnos"', 'id="turno"') },
  { workshop: T, step: 0, test: 2, what: 'sin main', code: chain(swap('    <main>', '    <div>'), swap('    </main>', '    </div>')) },
  { workshop: T, step: 0, test: 3, what: 'sin box-sizing', code: swap('      * {\n        box-sizing: border-box;\n      }\n', '') },
  { workshop: T, step: 0, test: 3, what: 'content-box', code: swap('box-sizing: border-box;', 'box-sizing: content-box;') },
  { workshop: T, step: 0, test: 4, what: 'flex en los enlaces', code: swap('      nav {\n        display: flex;', '      nav a {\n        display: flex;') },
  { workshop: T, step: 0, test: 4, what: 'sin gap', code: swap('        display: flex;\n        gap: 1rem;\n', '        display: flex;\n') },
  { workshop: T, step: 0, test: 5, what: 'sin @media', code: swap('@media (min-width: 600px)', '@media all') },
  { workshop: T, step: 0, test: 5, what: 'max-width', code: swap('(min-width: 600px)', '(max-width: 600px)') },
  { workshop: T, step: 0, test: 6, what: 'dos columnas', code: swap('repeat(3, 1fr)', 'repeat(2, 1fr)') },
  { workshop: T, step: 0, test: 6, what: 'desde 700 px', code: swap('(min-width: 600px)', '(min-width: 700px)') },
  { workshop: T, step: 0, test: 6, what: 'flex en vez de grid', code: swap('          display: grid;', '          display: flex;') },
  { workshop: T, step: 0, test: 7, what: 'en px', code: swap('font-size: 1rem;', 'font-size: 16px;') },
  { workshop: T, step: 0, test: 8, what: 'sin borde', code: swap('        border: 1px solid #888;\n', '') },
  { workshop: T, step: 0, test: 8, what: 'border: none', code: swap('border: 1px solid #888;', 'border: none;') },
  { workshop: T, step: 0, test: 8, what: 'sin relleno', code: swap('padding: 1rem;', 'padding: 0;') },
  { workshop: T, step: 0, test: 8, what: 'el borde y después border-style: none', code: swap('border: 1px solid #888;', 'border: 1px solid #888;\n        border-style: none;') },
  { workshop: T, step: 0, test: 8, what: 'borde de ancho 0', code: swap('border: 1px solid #888;', 'border: 0 solid #888;') },
  { workshop: T, step: 0, test: 6, what: 'un selector roto en la lista de main', code: swap('        main {\n          display: grid;', '        main, p:::x {\n          display: grid;') },
  { workshop: T, step: 0, test: 6, what: 'la grilla en @supports', code: swap('@media (min-width: 600px) {', '@supports (display: grid) {') },
  { workshop: T, step: 0, test: 5, what: 'not print (vale también en el teléfono)', code: swap('(min-width: 600px)', 'not print') },
];

/** Otras formas correctas: tienen que pasar todas las pruebas de su paso. */
export const HTML_VARIANTS: readonly HtmlVariant[] = [
  { workshop: F, step: 0, what: 'es-CL', code: swap('lang="es"', 'lang="es-CL"') },
  { workshop: F, step: 2, what: 'con otro texto en la tripulación', code: swap('<li>Ada, capitana</li>', '<li>Ada (capitana)</li>') },
  { workshop: F, step: 4, what: 'con ./', code: swap('src="aurora.png"', 'src="./aurora.png"') },
  { workshop: F, step: 7, what: 'el label envuelve al campo', code: swap('<label for="fecha">Fecha de salida</label>\n      <input id="fecha" name="fecha" type="date" required />', '<label>Fecha de salida <input name="fecha" type="date" required /></label>') },
  { workshop: F, step: 7, what: 'un input submit', code: swap('<button>Apartar el asiento</button>', '<input type="submit" value="Apartar el asiento" />') },
  { workshop: F, step: 6, what: 'method en mayúsculas', code: swap('method="post"', 'method="POST"') },
  { workshop: T, step: 0, what: 'tres 1fr', code: swap('repeat(3, 1fr)', '1fr 1fr 1fr') },
  { workshop: T, step: 0, what: 'el @media en rem', code: swap('(min-width: 600px)', '(min-width: 37.5rem)') },
  { workshop: T, step: 0, what: 'el @media con rango', code: swap('(min-width: 600px)', '(width >= 600px)') },
  { workshop: T, step: 0, what: 'box-sizing heredado', code: swap('      * {\n        box-sizing: border-box;\n      }\n', '      html {\n        box-sizing: border-box;\n      }\n      *, *::before, *::after {\n        box-sizing: inherit;\n      }\n') },
  { workshop: T, step: 0, what: 'el nav por su clase', code: chain(swap('    <nav>', '    <nav class="menu">'), swap('      nav {\n', '      .menu {\n')) },
  { workshop: T, step: 0, what: 'column-gap', code: swap('        display: flex;\n        gap: 1rem;\n', '        display: flex;\n        column-gap: 1rem;\n') },
  { workshop: T, step: 0, what: 'el borde por partes', code: swap('border: 1px solid #888;', 'border-width: 1px;\n        border-style: solid;') },
  { workshop: T, step: 0, what: 'minmax(0, 1fr)', code: swap('repeat(3, 1fr)', 'repeat(3, minmax(0, 1fr))') },
  { workshop: T, step: 0, what: 'el atajo font', code: swap('font-size: 1rem;', 'font: 1rem/1.5 system-ui;') },
  { workshop: T, step: 0, what: 'padding-block y padding-inline', code: swap('padding: 1rem;', 'padding-block: 0.5rem;\n        padding-inline: 1rem;') },
  { workshop: T, step: 0, what: 'el relleno por lados', code: swap('padding: 1rem;', 'padding: 0 1rem;') },
  { workshop: T, step: 0, what: 'el @media con el rango al revés', code: swap('(min-width: 600px)', '(600px <= width)') },
  { workshop: T, step: 0, what: 'un display mal escrito después del bueno (el navegador lo ignora)', code: swap('          display: grid;', '          display: grid;\n          display: gird;') },
  { workshop: T, step: 0, what: 'display en dos palabras', code: swap('          display: grid;', '          display: block grid;') },
  { workshop: T, step: 0, what: 'gap con dos valores', code: swap('        display: flex;\n        gap: 1rem;\n', '        display: flex;\n        gap: 0 1rem;\n') },
];

// El taller y el lab de HTML y CSS. El programa es una página entera, que no corre: se lee con `DOMParser` (html.ts) y
// las pruebas miran qué elementos quedaron y qué valor le da la cascada a cada propiedad, no cómo se escribió. Un
// `<script>` no corre aquí ni en la vista previa. Los ids son claves del progreso guardado: no se renombran.

import { all, attr, before, cascaded, fields, labelOf, pageOf, styleOf, textOf } from '../html';
import type { StepRun, WorkshopDef } from '../types';

// ── Taller: Ficha de la nave ─────────────────────────────────────────────────

const HEAD = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Ficha de la nave</title>
  </head>
  <body>
`;
const END = `  </body>
</html>
`;
const TITULO = `    <h1>Aurora</h1>
    <p>Nave de carga de la flota del sur. Lleva agua, semillas y repuestos.</p>
`;
const FOTO = `    <img src="aurora.png" alt="La Aurora acoplada a la estación, con la bodega abierta" width="600" height="300" />
`;
const ENLACE = `    <p><a href="#ruta">Ver la ruta del viaje</a></p>
`;
const TRIPULACION = `    <h2>Tripulación</h2>
    <ul>
      <li>Ada, capitana</li>
      <li>Bruno, piloto</li>
      <li>Carla, ingeniera</li>
    </ul>
`;
const ruta = (id: string) => `    <h2${id}>Ruta</h2>
    <ol>
      <li>Tierra</li>
      <li>Luna</li>
      <li>Marte</li>
    </ol>
`;
const RESERVA = `    <h2>Pedir un asiento</h2>
    <form action="/asientos" method="post">
      <label for="nombre">Nombre</label>
      <input id="nombre" name="nombre" required />
`;
const FECHA = `      <label for="fecha">Fecha de salida</label>
      <input id="fecha" name="fecha" type="date" required />
      <button>Apartar el asiento</button>
`;
const FIN_FORM = `    </form>
`;

const ficha = (body: string) => `${HEAD}${body}${END}`;

/** El `<h2>` que dice exactamente `text`. */
const h2 = (run: StepRun, text: string) => all(run, 'h2').find((h) => textOf(h) === text);

/** La primera lista de `tag` que viene después de `after`. */
const listAfter = (run: StepRun, tag: 'ul' | 'ol', after: Element | undefined) => all(run, tag).find((l) => before(after, l));
const items = (list: Element | undefined) => (list ? [...list.children].filter((c) => c.tagName === 'LI').map(textOf) : []);

/** Las palabras de un texto sin tildes ni mayúsculas, para leer el de un enlace. */
const words = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

const form = (run: StepRun) => all(run, 'form')[0];
const field = (run: StepRun, name: string) => fields(run).find((f) => attr(f, 'name') === name && !!f.closest('form'));
const everyFieldLabelled = (run: StepRun) => fields(run).length > 0 && fields(run).every((f) => labelOf(run, f) !== undefined);

const labelsTest = {
  text: 'Cada campo tiene su `<label>` con texto: unido por `for` al `id` del campo, o envolviéndolo.',
  hint: 'El `for` del `<label>` dice lo mismo que el `id` del campo, letra por letra.',
  check: everyFieldLabelled,
};

const fichaDeLaNave: WorkshopDef = {
  id: 'ficha-de-la-nave',
  kind: 'taller',
  lang: 'html',
  trackId: 'html-css',
  title: 'Ficha de la nave',
  tagline: 'La página de la Aurora: quién viaja, por dónde va y un formulario para reservar un asiento.',
  topics: ['encabezados', 'listas', 'imágenes y alt', 'enlaces', 'formularios y label'],
  intro:
    'La estación quiere una página por nave. Vas a escribir la de la **Aurora** en un solo archivo de HTML, paso a paso. ' +
    'Nada corre: la página se lee como la leería un navegador, y la vista previa muestra cómo queda.',
  start: `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
  </head>
  <body>
  </body>
</html>
`,
  steps: [
    {
      instructions: [
        'Lo primero no se ve en la página: el **idioma** y el **título** de la pestaña. El idioma es un atributo de `<html>`, y el título va en `<head>`:',
        '',
        '```html',
        '<html lang="en">',
        '  <head>',
        '    <title>Harbor log</title>',
        '  </head>',
        '```',
        '',
        'Marca la página como escrita en **español** y ponle de título `Ficha de la nave`.',
      ].join('\n'),
      tests: [
        {
          text: 'La página dice que está en español: `<html lang="es">`.',
          hint: 'El atributo va en la etiqueta que abre `<html>`, no en otra.',
          check: (run) => /^es(-|$)/i.test(attr(pageOf(run).doc.documentElement, 'lang') ?? ''),
        },
        {
          text: 'La pestaña dice `Ficha de la nave`.',
          hint: 'Un `<title>` dentro de `<head>`, después del `<meta>`.',
          check: (run) => all(run, 'head > title').length === 1 && textOf(all(run, 'head > title')[0]) === 'Ficha de la nave',
        },
      ],
      solution: ficha(''),
    },
    {
      instructions: [
        'Ahora lo que se ve, dentro de `<body>`. `<h1>` es el título de la página, y hay **uno** solo. Un párrafo es `<p>`:',
        '',
        '```html',
        '<h1>Puerto Sur</h1>',
        '<p>El muelle de las naves que vienen de Marte.</p>',
        '```',
        '',
        'Titula la página `Aurora` y, debajo, cuenta en un párrafo qué es: una nave de carga de la flota del sur, que lleva agua, semillas y repuestos.',
      ].join('\n'),
      tests: [
        {
          text: 'Hay un solo `<h1>` y dice `Aurora`.',
          hint: 'El título principal es `<h1>`; `<h2>` es para los subtítulos.',
          check: (run) => all(run, 'body h1').length === 1 && textOf(all(run, 'h1')[0]) === 'Aurora',
        },
        {
          text: 'Debajo del título, un párrafo (`<p>`) dice qué es la nave.',
          hint: 'El texto va entre `<p>` y `</p>`, después del `</h1>`.',
          check: (run) => all(run, 'body p').some((p) => textOf(p) !== '' && before(all(run, 'h1')[0], p)),
        },
      ],
      solution: ficha(TITULO),
    },
    {
      instructions: [
        'Un subtítulo es `<h2>`: el siguiente nivel, sin saltarse ninguno. Una lista con viñetas es `<ul>`, y cada cosa de la lista va en su `<li>`:',
        '',
        '```html',
        '<h2>Muelles</h2>',
        '<ul>',
        '  <li>Norte</li>',
        '  <li>Sur</li>',
        '</ul>',
        '```',
        '',
        'Al final del `<body>`, agrega el subtítulo `Tripulación` y, debajo, la lista de quienes viajan: `Ada, capitana`, `Bruno, piloto` y `Carla, ingeniera`.',
      ].join('\n'),
      tests: [
        {
          text: 'Un `<h2>` dice `Tripulación`.',
          hint: 'Un subtítulo, no un párrafo en negrita: `<h2>`.',
          check: (run) => h2(run, 'Tripulación') !== undefined,
        },
        {
          text: 'Debajo, una lista con viñetas (`<ul>`) tiene a Ada, a Bruno y a Carla, cada una en su `<li>`.',
          hint: 'Tres `<li>` dentro del mismo `<ul>`: uno por persona, en ese orden.',
          check: (run) => {
            const li = items(listAfter(run, 'ul', h2(run, 'Tripulación')));
            return li.length === 3 && ['Ada', 'Bruno', 'Carla'].every((name, i) => li[i].includes(name));
          },
        },
      ],
      solution: ficha(`${TITULO}${TRIPULACION}`),
    },
    {
      instructions: [
        'Cuando el **orden** importa, la lista es numerada: `<ol>`. Sus `<li>` son los mismos, y el navegador les pone el número:',
        '',
        '```html',
        '<ol>',
        '  <li>Cargar</li>',
        '  <li>Despegar</li>',
        '</ol>',
        '```',
        '',
        'Después de la tripulación, agrega el subtítulo `Ruta` y las paradas del viaje, en orden: `Tierra`, `Luna` y `Marte`.',
      ].join('\n'),
      tests: [
        {
          text: 'Un `<h2>` dice `Ruta`, después del de la tripulación.',
          hint: 'El nuevo `<h2>` va más abajo que la lista de la tripulación.',
          check: (run) => before(h2(run, 'Tripulación'), h2(run, 'Ruta')),
        },
        {
          text: 'Debajo, una lista **numerada** dice `Tierra`, `Luna` y `Marte`, en ese orden.',
          hint: 'Una ruta tiene orden: `<ol>`, no `<ul>`. Cada parada en su `<li>`, y solo el nombre.',
          check: (run) => {
            const li = items(listAfter(run, 'ol', h2(run, 'Ruta')));
            return li.length === 3 && li.join('|') === 'Tierra|Luna|Marte';
          },
        },
      ],
      solution: ficha(`${TITULO}${TRIPULACION}${ruta('')}`),
    },
    {
      instructions: [
        '`<img>` pone una imagen: `src` es el archivo y `alt`, el texto que la **reemplaza** para quien no la ve. `width` y `height` le guardan el lugar antes de que llegue. No tiene contenido, así que no se cierra con otra etiqueta:',
        '',
        '```html',
        '<img src="muelle.jpg" alt="Tres naves en el muelle norte, de noche" width="800" height="450" />',
        '```',
        '',
        'Debajo del párrafo, pon la foto `aurora.png`, de 600 por 300. Su `alt` dice lo que se ve en ella: la Aurora acoplada a la estación, con la bodega abierta. ' +
          'En la vista previa no carga (aquí no se baja nada), así que vas a ver justo lo que ve quien no puede verla.',
      ].join('\n'),
      tests: [
        {
          text: 'La foto `aurora.png` está en la página.',
          hint: 'El nombre del archivo va en `src`, tal cual, sin carpetas delante.',
          check: (run) => all(run, 'img').some((i) => (attr(i, 'src') ?? '').endsWith('aurora.png')),
        },
        {
          text: 'Su `alt` dice qué muestra: no está vacío, ni es el nombre del archivo, ni dice solo «foto» o «imagen».',
          hint: 'Escribe en el `alt` lo que le contarías a alguien por teléfono.',
          check: (run) =>
            all(run, 'img').some((i) => {
              const alt = attr(i, 'alt') ?? '';
              return (attr(i, 'src') ?? '').endsWith('aurora.png') && alt !== '' && !/\.(png|jpe?g|gif|webp)\b/i.test(alt) && !/^(una |la )?(foto|imagen|image|img)$/i.test(alt);
            }),
        },
        {
          text: 'Tiene `width="600"` y `height="300"`, para que la página no salte cuando llega.',
          hint: 'Los dos atributos van en el mismo `<img>`, solo con el número: sin `px`.',
          check: (run) => all(run, 'img').some((i) => attr(i, 'width') === '600' && attr(i, 'height') === '300'),
        },
      ],
      solution: ficha(`${TITULO}${FOTO}${TRIPULACION}${ruta('')}`),
    },
    {
      instructions: [
        'Un enlace es `<a>`, y `href` dice adónde lleva. Con `#` y un nombre, salta a la parte de la página que tenga ese `id`, que no se repite:',
        '',
        '```html',
        '<a href="#muelles">Los muelles de la estación</a>',
        '…',
        '<h2 id="muelles">Muelles</h2>',
        '```',
        '',
        'El texto del enlace se entiende **solo**: un lector de pantalla puede leer nada más que los enlaces. Dale al subtítulo `Ruta` el `id` `ruta` ' +
          'y, debajo de la foto, agrega un párrafo con un enlace que lleve a él.',
      ].join('\n'),
      tests: [
        {
          text: 'El subtítulo `Ruta` tiene `id="ruta"`, y nada más en la página tiene ese `id`.',
          hint: 'El `id` va en la etiqueta que abre el subtítulo de la ruta, no en su lista ni en el enlace.',
          check: (run) => all(run, '[id="ruta"]').length === 1 && textOf(all(run, '[id="ruta"]')[0]) === 'Ruta' && all(run, '[id="ruta"]')[0].tagName === 'H2',
        },
        {
          text: 'Un enlace lleva a `#ruta`.',
          hint: 'Sin el `#`, el navegador buscaría otra página llamada `ruta`.',
          check: (run) => all(run, 'a').some((a) => attr(a, 'href') === '#ruta'),
        },
        {
          text: 'El texto del enlace dice adónde lleva: nada de «aquí» ni «haz clic».',
          hint: 'Algo como «Ver la ruta del viaje»: que se entienda aunque se lea solo.',
          check: (run) =>
            all(run, 'a').some((a) => {
              const w = words(textOf(a));
              return attr(a, 'href') === '#ruta' && w.length > 0 && !w.some((x) => ['aqui', 'aca', 'clic', 'click', 'link', 'enlace'].includes(x));
            }),
        },
      ],
      solution: ficha(`${TITULO}${FOTO}${ENLACE}${TRIPULACION}${ruta(' id="ruta"')}`),
    },
    {
      instructions: [
        'Un formulario es `<form>`: `action` dice adónde van los datos y `method`, cómo. Cada campo lleva su `<label>`, unido por `for` a su `id`, y un `name`, que es con lo que el dato viaja:',
        '',
        '```html',
        '<form action="/turnos" method="post">',
        '  <label for="muelle">Muelle</label>',
        '  <input id="muelle" name="muelle" required />',
        '```',
        '',
        'Al final, agrega el subtítulo `Pedir un asiento` y un formulario que mande a `/asientos` con `post` (pedir un asiento cambia algo). ' +
          'Por ahora tiene un campo, obligatorio, para el nombre: `name="nombre"`.',
      ].join('\n'),
      tests: [
        {
          text: 'Un formulario manda a `/asientos` con `method="post"`.',
          hint: 'Los dos atributos van en `<form>`. Con `get`, el pedido quedaría escrito en la dirección.',
          check: (run) => attr(form(run), 'action') === '/asientos' && (attr(form(run), 'method') ?? '').toLowerCase() === 'post',
        },
        {
          text: 'Dentro, un campo con `name="nombre"` no se deja vacío.',
          hint: 'El campo va antes de `</form>`, y `required` no deja enviarlo vacío.',
          check: (run) => field(run, 'nombre')?.hasAttribute('required') === true,
        },
        labelsTest,
      ],
      solution: ficha(`${TITULO}${FOTO}${ENLACE}${TRIPULACION}${ruta(' id="ruta"')}${RESERVA}${FIN_FORM}`),
    },
    {
      instructions: [
        '`type` cambia el campo: con `date`, el teléfono muestra un calendario. Un `<button>` dentro del formulario lo **envía** (con `type="button"`, no):',
        '',
        '```html',
        '<label for="llegada">Llegada</label>',
        '<input id="llegada" name="llegada" type="date" />',
        '<button>Pedir turno</button>',
        '```',
        '',
        'Agrega al formulario la fecha de salida, obligatoria y con `name="fecha"`, y un botón `Apartar el asiento` que lo envíe.',
      ].join('\n'),
      tests: [
        {
          text: 'Un campo de fecha (`type="date"`) con `name="fecha"` no se deja vacío.',
          hint: 'Con `type="date"` y `required`, como el del nombre.',
          check: (run) => {
            const f = field(run, 'fecha');
            return (attr(f, 'type') ?? '').toLowerCase() === 'date' && f?.hasAttribute('required') === true;
          },
        },
        labelsTest,
        {
          text: 'Un botón `Apartar el asiento`, dentro del formulario, lo envía.',
          hint: 'El `<button>` va antes de `</form>`, y sin `type="button"`, que lo deja sin enviar.',
          check: (run) =>
            all(run, 'form button, form input[type="submit" i]').some((b) => {
              const type = (attr(b, 'type') ?? 'submit').toLowerCase();
              return type === 'submit' && (b.tagName === 'BUTTON' ? textOf(b) : attr(b, 'value')) === 'Apartar el asiento';
            }),
        },
      ],
      solution: ficha(`${TITULO}${FOTO}${ENLACE}${TRIPULACION}${ruta(' id="ruta"')}${RESERVA}${FECHA}${FIN_FORM}`),
    },
  ],
};

// ── Lab: Tablero de la bahía ─────────────────────────────────────────────────

const TABLERO_START = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Tablero de la bahía</title>
    <style>
    </style>
  </head>
  <body>
    <h1>Tablero de la bahía</h1>
  </body>
</html>
`;

const TABLERO_SOLUTION = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Tablero de la bahía</title>
    <style>
      * {
        box-sizing: border-box;
      }
      body {
        font-size: 1rem;
      }
      nav {
        display: flex;
        gap: 1rem;
      }
      .tarjeta {
        padding: 1rem;
        border: 1px solid #888;
      }
      @media (min-width: 600px) {
        main {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1rem;
        }
      }
    </style>
  </head>
  <body>
    <h1>Tablero de la bahía</h1>
    <nav>
      <a href="#carga">Carga</a>
      <a href="#turnos">Turnos</a>
      <a href="#clima">Clima</a>
    </nav>
    <main>
      <section class="tarjeta" id="carga">
        <h2>Carga</h2>
        <p>Quedan 12 toneladas de agua.</p>
      </section>
      <section class="tarjeta" id="turnos">
        <h2>Turnos</h2>
        <p>Hoy está de guardia Bruno.</p>
      </section>
      <section class="tarjeta" id="clima">
        <h2>Clima</h2>
        <p>Tormenta solar a las 18:00.</p>
      </section>
    </main>
  </body>
</html>
`;

const SECTIONS = ['carga', 'turnos', 'clima'];
const cards = (run: StepRun) => all(run, 'main > section.tarjeta');

/** `repeat(3, 1fr)` o `1fr 1fr 1fr`, con los espacios que sean. */
const threeEqual = (v: string | undefined) => {
  const col = '(?:1fr|minmax\\(0(?:px)?,1fr\\))';
  return !!v && new RegExp(`^(?:repeat\\(3,${col}\\)|(${col})\\1\\1)$`).test(v.replace(/\s+/g, ''));
};

/** `box-sizing` de un elemento, siguiendo `inherit` hasta quien lo declara (el patrón de `html` y `*` que se usa mucho). */
function boxSizing(run: StepRun, el: Element | null): string | undefined {
  if (!el) return undefined;
  const v = cascaded(pageOf(run), el, 'box-sizing');
  return v === 'inherit' ? boxSizing(run, el.parentElement) : v;
}

const filled = (v: string | undefined) => !!v && !/^(0|0px|0rem|0em|none)$/.test(v);
const SIDES = ['top', 'right', 'bottom', 'left'];
/** Si alguno de sus lados tiene relleno. */
const padded = (run: StepRun, el: Element) => SIDES.some((s) => filled(cascaded(pageOf(run), el, `padding-${s}`)));
/** Si alguno de sus lados tiene un borde que se ve: un estilo que no es `none` ni `hidden`, y un ancho que no es 0. */
const bordered = (run: StepRun, el: Element) =>
  SIDES.some((s) => {
    const style = cascaded(pageOf(run), el, `border-${s}-style`) ?? 'none';
    const width = cascaded(pageOf(run), el, `border-${s}-width`) ?? 'medium';
    return !/^(none|hidden)$/.test(style) && filled(width);
  });

const tablero: WorkshopDef = {
  id: 'tablero-de-la-bahia',
  kind: 'lab',
  lang: 'html',
  trackId: 'html-css',
  title: 'Tablero de la bahía',
  tagline: 'La página que dice qué pasa en la bahía: un menú en fila y tres tarjetas que se acomodan al teléfono. Sin guía.',
  topics: ['nav y main', 'box-sizing', 'flexbox', 'grid', '@media', 'rem'],
  intro:
    'La bahía de carga quiere un tablero en una pantalla, y que también se lea en el teléfono. Lee las historias de usuario y escribe la página y su CSS. ' +
    'Como es un solo archivo, el CSS va en el `<style>` de `<head>`, no en una hoja aparte. Las pruebas miran la página a 390, a 600 y a 1024 px ' +
    'de ancho, y la vista previa se puede ver con esos mismos anchos.',
  start: TABLERO_START,
  steps: [
    {
      instructions: [
        '**Historias de usuario**',
        '',
        '1. Debajo del título, un `<nav>` con tres enlaces, directo dentro de él, a `#carga`, `#turnos` y `#clima`, en ese orden.',
        '2. Cada enlace lleva a una tarjeta: un `<section class="tarjeta">` con ese `id` y su `<h2>`.',
        '3. Las tres tarjetas van juntas, directo dentro de `<main>`.',
        '4. En toda la página, el ancho de una caja cuenta su relleno y su borde (`box-sizing`).',
        '5. El `<nav>` pone sus enlaces en fila con flexbox, y los separa con `gap`.',
        '6. En un teléfono, las tarjetas van una debajo de otra. Desde los 600 px de ancho, `<main>` es una grilla de tres columnas iguales.',
        '7. La letra de `<body>` se mide en `rem`.',
        '8. Cada tarjeta tiene relleno y un borde.',
      ].join('\n'),
      tests: [
        {
          text: 'El `<nav>` tiene tres enlaces, directo dentro de él, a `#carga`, `#turnos` y `#clima`.',
          hint: 'Sin una lista en medio: los `<a>` son hijos del `<nav>`, y así flexbox los pone en fila.',
          check: (run) => all(run, 'nav > a').map((a) => attr(a, 'href')).join(' ') === '#carga #turnos #clima',
        },
        {
          text: 'Hay tres `<section class="tarjeta">`, con los `id` `carga`, `turnos` y `clima`, y cada una con su `<h2>`.',
          hint: 'El `id` de cada tarjeta es lo que va después del `#` en su enlace.',
          check: (run) => {
            const found = all(run, 'section.tarjeta');
            return found.length === 3 && SECTIONS.every((id) => found.some((s) => attr(s, 'id') === id && textOf(s.querySelector('h2')) !== ''));
          },
        },
        {
          text: 'Las tres tarjetas están directo dentro de `<main>`.',
          hint: 'Un solo `<main>`, con las tres `<section>` como hijas: la grilla las acomoda a ellas.',
          check: (run) => all(run, 'main').length === 1 && cards(run).length === 3,
        },
        {
          text: 'Todas las cajas de la página usan `box-sizing: border-box`.',
          hint: 'Una sola regla, con un selector que alcance a todos los elementos de la página.',
          check: (run) => all(run, 'body, body *').every((el) => boxSizing(run, el) === 'border-box'),
        },
        {
          text: 'El `<nav>` usa `display: flex` y separa los enlaces con `gap`.',
          hint: 'Las dos declaraciones van en la regla del `nav`: flexbox se pone en el contenedor, no en los enlaces.',
          check: (run) => /^(inline-)?flex$/.test(styleOf(run, 'nav', 'display') ?? '') && filled(styleOf(run, 'nav', 'column-gap')),
        },
        {
          text: 'En una pantalla de 390 px, las tarjetas van una debajo de otra.',
          hint: 'Se escribe primero el teléfono: la grilla de tres columnas va dentro de un `@media` que empieza en 600 px.',
          check: (run) => {
            const display = styleOf(run, 'main', 'display', 390) ?? '';
            const columns = styleOf(run, 'main', 'grid-template-columns', 390);
            return cards(run).length === 3 && (!/grid$/.test(display) || columns === undefined || columns === 'none' || columns === '1fr');
          },
        },
        {
          text: 'Desde los 600 px, `<main>` es una grilla (`display: grid`) de tres columnas iguales.',
          hint: 'Tres columnas iguales se piden con la unidad `fr` en `grid-template-columns`; el `@media` empieza justo en 600 px.',
          check: (run) =>
            [600, 1024].every((w) => /^(inline-)?grid$/.test(styleOf(run, 'main', 'display', w) ?? '') && threeEqual(styleOf(run, 'main', 'grid-template-columns', w))),
        },
        {
          text: 'La letra de `<body>` se mide en `rem`.',
          hint: '`font-size` en la regla de `body`: con `rem`, crece si la persona agranda la letra del navegador.',
          check: (run) => /^\d*\.?\d+rem$/.test(styleOf(run, 'body', 'font-size') ?? ''),
        },
        {
          text: 'Cada tarjeta tiene relleno (`padding`) y un borde.',
          hint: 'En la regla de las tarjetas: un relleno que no sea 0, y un borde con su ancho, su estilo y su color.',
          check: (run) => cards(run).length === 3 && cards(run).every((c) => padded(run, c) && bordered(run, c)),
        },
      ],
      solution: TABLERO_SOLUTION,
    },
  ],
};

export const HTML_WORKSHOPS: readonly WorkshopDef[] = [fichaDeLaNave, tablero];

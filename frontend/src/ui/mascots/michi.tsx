// Michi: una gata atigrada sentada sobre la tecla Esc, como en la hoja de mascotas (docs/referencias/mascotas.html).
// Todo el que programa con gato en casa sabe dónde se sienta, y Esc es la tecla más importante de Vim. Es relajada y un
// poco presumida: te anima con ronroneos y se atribuye tus aciertos. Se abre con el logro `michi`.
//
// Aquí va lo suyo: la forma y sus colores (el naranja, las rayas, el rosado de las orejas y las mejillas, la tecla y la
// cara siempre oscura). La tecla no salta con ella al celebrar: es su asiento. La palabra «Esc» va en trazos y no en
// texto, así se ve igual con las letras de cualquier tema. El trazo, el brillo y el piso los pone el tema (las
// variables --mascot-*).

import type { CSSProperties } from 'react';
import type { MascotDef, MascotMood } from './types';

/** Los colores de Michi, iguales en todos los temas y en los dos modos. */
const COLORS = {
  '--michi-orange': '#f2a65a',
  '--michi-stripe': '#9a5420',
  '--michi-ear': '#ff9fb0',
  '--michi-pink': '#ff8fa3',
  '--michi-key': '#f3ece0',
  '--michi-keytop': '#fffdf8',
  '--michi-ink': '#1d1b17',
  '--michi-white': '#ffffff',
} as CSSProperties;

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return <path className="michi-face" d="M48 48Q52 42 56 48M64 48Q68 42 72 48" />;
    case 'durmiendo':
      return <path className="michi-face" d="M48.5 47Q52 50.5 55.5 47M64.5 47Q68 50.5 71.5 47" />;
    case 'sorprendido':
      return (
        <g>
          <circle className="michi-white michi-face is-thin" cx="52" cy="46.5" r="5" />
          <circle className="michi-white michi-face is-thin" cx="68" cy="46.5" r="5" />
          <ellipse className="michi-ink" cx="52" cy="46.5" rx="1.4" ry="3.4" />
          <ellipse className="michi-ink" cx="68" cy="46.5" rx="1.4" ry="3.4" />
        </g>
      );
    case 'pensando':
      return (
        <g>
          <path className="michi-face is-thin" d="M63.5 38.5Q68 35 73 37.5" />
          <ellipse className="michi-ink" cx="53.6" cy="45.2" rx="3.6" ry="4.9" />
          <ellipse className="michi-ink" cx="69.6" cy="45.2" rx="3.6" ry="4.9" />
          <circle className="michi-white" cx="54.9" cy="43.2" r="1.3" />
          <circle className="michi-white" cx="70.9" cy="43.2" r="1.3" />
        </g>
      );
    default:
      return (
        <g className="mascot-eyes">
          <ellipse className="michi-ink" cx="52" cy="47" rx="3.6" ry="4.9" />
          <ellipse className="michi-ink" cx="68" cy="47" rx="3.6" ry="4.9" />
          <circle className="michi-white" cx="53.3" cy="45" r="1.3" />
          <circle className="michi-white" cx="69.3" cy="45" r="1.3" />
        </g>
      );
  }
}

/** La nariz y la boca de gata: la «ω» contenta, abierta al celebrar, una «o» de sorpresa, casi recta pensando. */
function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="michi-ink" d="M54 56Q60 66 66 56Z" />
          <path className="michi-tongue" d="M57.4 60.4Q60 58.8 62.6 60.4 60 62.6 57.4 60.4Z" />
          <path className="michi-face is-thin" d="M58 53h4" />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <path className="michi-face is-thin" d="M58 53h4M60 53v2" />
          <ellipse className="michi-ink" cx="60" cy="58.5" rx="2.2" ry="2.8" />
        </>
      );
    case 'pensando':
      return <path className="michi-face is-thin" d="M58 53h4M60 53v2M54 57.5q3 1 6 0q3 1 6 0" />;
    case 'durmiendo':
      return <path className="michi-face is-thin" d="M58 53h4M60 53v2M57 57q3 1.6 6 0" />;
    default:
      return <path className="michi-face is-thin" d="M58 53h4M60 53v2M54 57q3 3 6 0q3 3 6 0" />;
  }
}

/** La cola: tranquila; en alto al celebrar; erizada de sorpresa (más gruesa); recogida durmiendo. */
const TAIL: Record<MascotMood, string> = {
  contento: 'M84 84C104 80 104 58 92 54',
  celebrando: 'M84 82C106 76 105 50 94 44',
  pensando: 'M84 84C104 80 104 58 92 54',
  sorprendido: 'M84 82C107 77 106 50 95 44',
  durmiendo: 'M84 86C102 88 106 72 97 66',
};

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="michi-spark" d="M14 15C14.5 19.5 16.5 21.5 21 22 16.5 22.5 14.5 24.5 14 29 13.5 24.5 11.5 22.5 7 22 11.5 21.5 13.5 19.5 14 15Z" />
          <path className="michi-spark" d="M104 16C104.4 19.9 106.1 21.6 110 22 106.1 22.4 104.4 24.1 104 28 103.6 24.1 101.9 22.4 98 22 101.9 21.6 103.6 19.9 104 16Z" />
          <path className="michi-spark" d="M14 46C14.3 48.6 15.4 49.7 18 50 15.4 50.3 14.3 51.4 14 54 13.7 51.4 12.6 50.3 10 50 12.6 49.7 13.7 48.6 14 46Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="michi-thought">
          <circle cx="86" cy="26" r="2.6" />
          <circle cx="94" cy="17" r="3.6" />
          <circle cx="104" cy="7" r="4.6" />
        </g>
      );
    case 'sorprendido':
      return <path className="michi-line" d="M31 25l-6-5M89 25l6-5M60 18v-8" />;
    case 'durmiendo':
      return (
        <>
          <path className="michi-line mascot-z" d="M84 22h7l-7 8h7" />
          <path className="michi-line mascot-z mascot-z2" d="M95 5h10l-10 11h10" />
        </>
      );
    default:
      return null;
  }
}

function MichiFigure({ mood }: { mood: MascotMood; size: number }) {
  const tail = TAIL[mood];
  return (
    <g style={COLORS}>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta la tecla. */}
      <path className="mascot-beam" d="M32 110 L36 104 H84 L88 110 Z" />
      <ellipse className="mascot-ground" cx="60" cy="110" rx="32" ry="3.5" />
      <g className="michi-key">
        <rect className="michi-keycap" x="30" y="82" width="60" height="24" rx="6" />
        <rect className="michi-keytop" x="35" y="84" width="50" height="15" rx="4" />
        <path className="michi-label" d="M57.4 89.2h-3.6v6.3h3.6M53.8 92.3h3.1M61.9 91.7c-.3-.6-.9-.9-1.6-.9-.9 0-1.5.5-1.5 1.2 0 1.6 3.2 1 3.2 2.7 0 .8-.7 1.3-1.6 1.3-.8 0-1.4-.4-1.7-1M66.3 91.6c-.4-.5-.9-.8-1.5-.8-1 0-1.7.9-1.7 2.4s.7 2.4 1.7 2.4c.6 0 1.1-.3 1.5-.8" />
      </g>
      <g className="mascot-figure">
        <g className={`michi-tail${mood === 'sorprendido' ? ' is-puffed' : ''}`}>
          <path className="michi-tail-edge" d={tail} />
          <path className="michi-tail-fur" d={tail} />
          <path className="michi-tail-stripes" d={tail} />
        </g>
        <ellipse className="michi-body" cx="60" cy="74" rx="20" ry="13" />
        <ellipse className="michi-body" cx="51" cy="84" rx="6" ry="4" />
        <ellipse className="michi-body" cx="69" cy="84" rx="6" ry="4" />
        <path className="michi-body" d="M41 40L43 22L56 31Z" />
        <path className="michi-body" d="M79 40L77 22L64 31Z" />
        <path className="michi-ear" d="M45 35l1-8 5 4ZM75 35l-1-8-5 4Z" />
        <circle className="michi-body" cx="60" cy="48" r="20" />
        <path className="michi-stripe" d="M60 29v6M53 30l1.5 5M67 30l-1.5 5" />
        <g className="michi-cheek">
          <ellipse cx="46" cy="57" rx="4.2" ry="2.6" />
          <ellipse cx="74" cy="57" rx="4.2" ry="2.6" />
        </g>
        <path className="michi-whisker" d="M41 55l8 1M41 60l8-1M79 55l-8 1M79 60l-8-1" />
        <Eyes mood={mood} />
        <Mouth mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const MICHI: MascotDef = {
  id: 'michi',
  name: 'Michi',
  tagline: 'Una gata atigrada, sentada en la tecla Esc.',
  Figure: MichiFigure,
  // La cabeza es lo alto entre las orejas; el cuello, donde la cabeza toca el cuerpo.
  anchors: (mood) => ({
    head: { x: 60, y: 30, w: 30 },
    eyes: mood === 'pensando' ? { l: [53.6, 45.2], r: [69.6, 45.2], size: 7 } : { l: [52, 47], r: [68, 47], size: 7 },
    neck: { x: 60, y: 67, w: 32 },
  }),
  lines: {
    bienvenida: [
      'Soy Michi. Me siento en Esc porque es la tecla más importante de Vim. De nada.',
      'Hola, soy Michi. Tú escribes, yo me siento en el teclado. Buen equipo.',
      'Soy Michi. Te enseño Vim a cambio de un rincón al sol.',
    ],
    saludo: [
      'Ah, llegaste. Te guardé el teclado tibio.',
      'Hola otra vez. Me bajo de Esc un ratito, para que empieces.',
      'Volviste. Yo nunca me fui: dormía sobre el teclado.',
    ],
    celebra: [
      'Eso es. Se nota que te estuve mirando.',
      'Ronroneo aprobado. Yo te ayudé, claro.',
      'Hecho. Lo anoto en mi lista de hazañas (las mías).',
      'Lo celebramos: tú pusiste las teclas, yo el ronroneo.',
    ],
    anima: [
      'Terminado. Los aciertos, míos; lo demás, culpa del teclado.',
      'Salió. Un par de siestas más de práctica y sale redondo.',
      'Hubo tropiezos, pero caíste de pie. Eso lo aprendiste de mí.',
      'Terminado. Ronroneo de aliento, sin cargo.',
    ],
    sinVidas: [
      'Uf. Los gatos tenemos siete vidas, no infinitas. Otra vuelta y sale.',
      'Se acabaron las vidas. Me estiro, bostezo y lo intentamos de nuevo.',
      'No pasa nada: un gato también falla un salto de vez en cuando.',
    ],
    legendarioFallido: [
      'De memoria es difícil hasta para mí. Bueno, casi.',
      'Lo legendario pide práctica. Y siestas. Sobre todo siestas.',
      'Casi. Lo legendario se intenta varias veces, como subir a la repisa.',
    ],
    pruebaFallida: [
      'Saltar no salió. Ni yo salto sin mirar antes.',
      'Mejor nivel por nivel: así se camina por el teclado sin borrar nada.',
      'Los niveles te esperan, y yo desde mi tecla.',
    ],
    sesion: [
      'Otra sesión para mi colección. Bueno, para la tuya.',
      'Por hoy, basta. Hora de mi siesta (y de la tuya, si quieres).',
      'Buen rato de teclado. Yo lo supervisé todo, por supuesto.',
    ],
    repasoVacio: [
      'Nada pendiente. Me hago un ovillo y a dormir.',
      'Todo al día. Ocupo el teclado para una siesta, si no te molesta.',
      'Sin pendientes. Ronroneo en modo suspensión.',
    ],
    sinServidor: [
      'El servidor no contesta. Le maúllo un rato y vuelvo.',
      'Sin servidor. Bah, yo tampoco contesto cuando duermo.',
      'El servidor duerme la siesta. Lo entiendo mejor que nadie.',
    ],
    puzzles: [
      'Sin vidas ni reloj. Como una tarde al sol: sin prisa.',
      'Elige uno. Yo ya elegí el más cómodo para sentarme.',
      'Si uno se resiste, déjalo y vuelve después. Los gatos hacemos eso con todo.',
      'Si me paro en hjkl, ¿cuenta como moverme en Vim?',
    ],
    talleres: [
      'Un paso, una siesta, otro paso. Así se arma un programa.',
      'Si el código no pasa, empújalo un poquito. Como yo con las tazas.',
      'Las pruebas en verde son como un rayo de sol en el teclado.',
    ],
  },
};

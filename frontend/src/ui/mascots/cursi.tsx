// Cursi, la mascota de por defecto hasta que llegó Prisma (sigue abierta para todos): el cursor de bloque del editor,
// que se escapó con ojos y patas. El cuerpo es el resaltador amarillo (el mismo color que el cursor del editor en
// Papel) con el borde apenas torcido, como un garabato en el margen del cuaderno. Es tierna y un poco cursi (de ahí el nombre): celebra en grande y consuela sin sermones.
//
// Aquí va lo suyo: la forma, sus colores (el amarillo, la cara siempre oscura, las mejillas rosadas) y su voz. El
// trazo, el brillo y el piso los pone el tema (las variables --mascot-* de cada capa): en Papel, la tinta del cuaderno
// y una sombra tenue, como en 43238ca; en Holograma, el contorno que brilla sobre el disco del proyector.

import type { CSSProperties } from 'react';
import type { MascotDef, MascotMood } from './types';

/** Los colores de Cursi, iguales en todos los temas y en los dos modos. */
const COLORS = {
  '--cursi-yellow': '#ffd43b',
  '--cursi-ink': '#1d1b17',
  '--cursi-pink': '#f58fb8',
  '--cursi-white': '#ffffff',
} as CSSProperties;

// El cuerpo: un bloque de cursor con el borde apenas torcido, como dibujado a mano.
const BODY =
  'M44 24.5C56 23.6 68 23.8 78.5 24.6Q87 25.2 87 33.5C87.6 50 87.2 69 86.6 87Q86.4 96 78 96.2C66 97 54 96.6 43.5 96Q35.2 95.6 35.5 87C35 69 35.4 49.5 36 33Q36.4 24.8 44 24.5Z';

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <g className="cursi-face">
          <path d="M46.5 54Q52 45.5 57.5 54" />
          <path d="M64.5 54Q70 45.5 75.5 54" />
        </g>
      );
    case 'durmiendo':
      return (
        <g className="cursi-face">
          <path d="M46.5 51Q52 56 57.5 51" />
          <path d="M64.5 51Q70 56 75.5 51" />
        </g>
      );
    case 'sorprendido':
      return (
        <g className="mascot-eyes">
          <path className="cursi-face" d="M45 40Q51 35.5 57 39.5M65 39.5Q71 35.5 77 40" />
          <circle className="cursi-white cursi-face" cx="52" cy="51" r="7.2" />
          <circle className="cursi-white cursi-face" cx="70" cy="51" r="7.2" />
          <circle className="cursi-ink" cx="52" cy="51.5" r="3.2" />
          <circle className="cursi-ink" cx="70" cy="51.5" r="3.2" />
        </g>
      );
    case 'pensando':
      return (
        <g className="mascot-eyes">
          <path className="cursi-face" d="M66 41Q71 37.5 76.5 40.5" />
          <ellipse className="cursi-ink" cx="54.5" cy="49.5" rx="4.2" ry="5.6" />
          <ellipse className="cursi-ink" cx="72.5" cy="49.5" rx="4.2" ry="5.6" />
          <circle className="cursi-white" cx="55.9" cy="47.2" r="1.5" />
          <circle className="cursi-white" cx="73.9" cy="47.2" r="1.5" />
        </g>
      );
    default:
      return (
        <g className="mascot-eyes">
          <ellipse className="cursi-ink" cx="52" cy="52" rx="4.6" ry="6.2" />
          <ellipse className="cursi-ink" cx="70" cy="52" rx="4.6" ry="6.2" />
          <circle className="cursi-white" cx="53.6" cy="49.4" r="1.7" />
          <circle className="cursi-white" cx="71.6" cy="49.4" r="1.7" />
        </g>
      );
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="cursi-ink" d="M51.5 63.5Q61 79 70.5 63.5Z" />
          <path className="cursi-tongue" d="M56.5 70.8Q61 67.8 65.5 70.8 61 74.6 56.5 70.8Z" />
        </>
      );
    case 'sorprendido':
      return <ellipse className="cursi-ink" cx="61" cy="68.5" rx="4.2" ry="5.2" />;
    case 'pensando':
      return <path className="cursi-face" d="M55 68.5Q60 66.8 66.5 67.5" />;
    case 'durmiendo':
      return <path className="cursi-face" d="M57 68Q61 70.5 65 68" />;
    default:
      return <path className="cursi-face" d="M53 65Q61 72.5 69 65" />;
  }
}

const ARMS: Record<MascotMood, string> = {
  contento: 'M36 64Q28 68 27 77M86 64Q94 68 95 77',
  celebrando: 'M36 56Q26 47 25 36M86 56Q96 47 97 36',
  pensando: 'M36 66Q29 72 29 80M86 62Q99 57 96 42',
  sorprendido: 'M36 60Q28 58 22 51M86 60Q94 58 100 51',
  durmiendo: 'M36 66Q31 74 32 82M86 66Q91 74 90 82',
};

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="cursi-spark" d="M17 13C17.5 17.5 19.5 19.5 24 20 19.5 20.5 17.5 22.5 17 27 16.5 22.5 14.5 20.5 10 20 14.5 19.5 16.5 17.5 17 13Z" />
          <path className="cursi-spark" d="M104 8C104.4 11.6 106.4 13.6 110 14 106.4 14.4 104.4 16.4 104 20 103.6 16.4 101.6 14.4 98 14 101.6 13.6 103.6 11.6 104 8Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="cursi-thought">
          <circle cx="95" cy="25" r="2.6" />
          <circle cx="102.5" cy="16" r="3.6" />
          <circle cx="111" cy="7" r="4.6" />
        </g>
      );
    case 'sorprendido':
      return <path className="cursi-line" d="M27 24l-6-6M95 24l6-6M61 15V7" />;
    case 'durmiendo':
      return (
        <>
          <path className="cursi-line mascot-z" d="M92 32h8l-8 9h8" />
          <path className="cursi-line mascot-z mascot-z2" d="M101 9h11l-11 12.5h11" />
        </>
      );
    default:
      return null;
  }
}

function CursiFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g style={COLORS}>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta el cuerpo. */}
      <path className="mascot-beam" d="M40 109 L46 96 H76 L82 109 Z" />
      <ellipse className="mascot-ground" cx="61" cy="109" rx="25" ry="3.5" />
      <g className="mascot-figure">
        <path className="cursi-line" d="M51 96v8h-4M71 96v8h4" />
        <path className="cursi-body" d={BODY} />
        <path className="cursi-shine" d="M43.5 34v17" />
        {(mood === 'contento' || mood === 'celebrando' || mood === 'durmiendo') && (
          <g className="cursi-cheek">
            <ellipse cx="45" cy="62" rx="4.2" ry="2.6" />
            <ellipse cx="77" cy="62" rx="4.2" ry="2.6" />
          </g>
        )}
        <Eyes mood={mood} />
        <Mouth mood={mood} />
        <path className="cursi-line" d={ARMS[mood]} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const CURSI: MascotDef = {
  id: 'cursi',
  name: 'Cursi',
  tagline: 'El cursor del editor, que se escapó con ojos y patas.',
  Figure: CursiFigure,
  // La cabeza es lo alto del bloque; el cuello, el medio del cuerpo, bajo la boca. Los ojos se corren al pensar.
  anchors: (mood) => ({
    head: { x: 61, y: 25, w: 50 },
    eyes:
      mood === 'pensando'
        ? { l: [54.5, 49.5], r: [72.5, 49.5], size: 8 }
        : { l: [52, mood === 'sorprendido' ? 51 : 52], r: [70, mood === 'sorprendido' ? 51 : 52], size: mood === 'sorprendido' ? 9 : 8 },
    neck: { x: 61, y: 79, w: 52 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Cursi, el cursor de la casa (sí, el nombre es cursi).',
      'Soy Cursi. Llevo toda la vida esperando a que escribas algo.',
      'Hola, soy Cursi. Prometo no parpadear cuando te equivoques.',
    ],
    saludo: [
      'Hola de nuevo. Te guardé el lugar donde quedaste.',
      '¡Llegaste! El cursor ya parpadeaba de impaciencia.',
      'Qué gusto verte otra vez. ¿Seguimos?',
    ],
    celebra: [
      '¡Lo lograste! Me dan ganas de parpadear de alegría.',
      '¡Qué bien te salió! Esto merece un :wq triunfal.',
      '¡Eso! Voy a enmarcar este commit.',
      'Me emociono y todo. ¿Me das un abrazo de cursor?',
    ],
    anima: [
      'Salió. Todo buen código tuvo antes un par de versiones peores.',
      'Terminado es mejor que perfecto. Lo perfecto queda para la revancha.',
      '¡Bien hecho! Cada tropiezo de hoy es un bug menos mañana.',
      'Paso a paso, como un buen depurador.',
    ],
    sinVidas: [
      'Ups. Hasta el mejor programa necesita un segundo intento.',
      'No es un fallo: es un punto de interrupción. Respira y sigue.',
      'Lo aprendido no se pierde. Otra vuelta y sale.',
    ],
    legendarioFallido: [
      'De memoria es otra cosa, ¿no? A la próxima sale.',
      'La memoria también se entrena. Otra vuelta cuando quieras.',
      'Casi, casi. Lo legendario a veces sale a la segunda (o a la tercera).',
    ],
    pruebaFallida: [
      'Saltar está sobrevalorado. Los niveles te esperan.',
      'Mejor jugarlos: así nada te toma por sorpresa después.',
      'Sin prisa: nivel a nivel también se llega, y es más divertido.',
    ],
    sesion: ['Tu yo del futuro te lo agradece.', 'Lo que se practica no se oxida.', 'Commit hecho. Mañana, otro.'],
    repasoVacio: [
      'Nada pendiente. Aprovecho para dormir una siesta.',
      'Cola vacía. Me voy a hibernar un rato.',
      'Sin pendientes: modo de suspensión activado.',
    ],
    sinServidor: [
      'El servidor no contesta. Debe estar en una reunión.',
      'Sin servidor no hay tabla. Mientras tanto, descanso.',
      'El servidor duerme. Lo entiendo perfectamente.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj: se piensa con calma.',
      'Todos están abiertos. Empieza por el que te llame.',
      'Un buen puzzle es un bug que alguien dejó a propósito.',
      'Si uno se resiste, prueba otro y vuelve después.',
    ],
    talleres: [
      'Un programa se escribe como un cuaderno: una línea a la vez.',
      'Lee el paso, escribe poquito y comprueba. Así se arma todo.',
      'Si una prueba no pasa, su pista dice por dónde mirar.',
      'Después del taller viene el lab: lo mismo, pero sin guía.',
    ],
  },
};
